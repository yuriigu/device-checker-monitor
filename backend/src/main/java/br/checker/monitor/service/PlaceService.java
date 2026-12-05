package br.checker.monitor.service;

import br.checker.monitor.dto.PlaceAddressRequest;
import br.checker.monitor.enums.DeviceStatus;
import br.checker.monitor.exception.BusinessRuleException;
import br.checker.monitor.exception.PlaceNameConflictException;
import br.checker.monitor.exception.ResourceNotFoundException;
import br.checker.monitor.dto.PlaceRequest;
import br.checker.monitor.model.Device;
import br.checker.monitor.model.Place;
import br.checker.monitor.model.PlaceAddress;
import br.checker.monitor.repository.DeviceRepository;
import br.checker.monitor.repository.PlaceRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Servico de lugares (places).
 *
 * <p>Anotacao {@link Service}: indica ao Spring que esta e uma camada de servico (business logic).
 * O Spring cria um bean singleton gerenciado pelo contêiner IoC.
 *
 * <p>Anotacao {@link Transactional}: garante que cada metodo publico rode dentro de uma
 * transacao do banco. Se houver excecao, a transacao e desfeita (rollback).
 */
@Service
@Transactional
public class PlaceService {

    private final PlaceRepository placeRepository;
    private final DeviceRepository deviceRepository;

    public PlaceService(PlaceRepository placeRepository, DeviceRepository deviceRepository) {
        this.placeRepository = placeRepository;
        this.deviceRepository = deviceRepository;
    }

    /**
     * Busca um lugar pelo ID ou lança ResourceNotFoundException se nao existir.
     */
    public Place findById(Long id) {
        return placeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Lugar nao encontrado com id: " + id));
    }

    /**
     * Mantém o endpoint de validação legado e confirma que o local tem endereço.
     */
    public void validateAddressRule(Long placeId) {
        Place place = findById(placeId);
        if (place.getAddress() == null) {
            throw new BusinessRuleException("O endereco do local e obrigatorio.");
        }
    }

    /**
     * Verifica se o nome do local já está cadastrado no sistema.
     */
    private void validateNameAvailable(String name, Long currentId) {
        String normalized = normalizeName(name);
        boolean taken = currentId == null
                ? placeRepository.existsByNormalizedName(normalized)
                : placeRepository.existsByNormalizedNameAndIdNot(normalized, currentId);
        if (taken) {
            throw new PlaceNameConflictException("Já existe um local com esse nome.");
        }
    }

    private String normalizeName(String name) {
        return name.strip().replaceAll("\\s+", " ");
    }

    public boolean isNameAvailable(String name, Long excludeId) {
        String normalized = normalizeName(name);
        return excludeId == null
                ? !placeRepository.existsByNormalizedName(normalized)
                : !placeRepository.existsByNormalizedNameAndIdNot(normalized, excludeId);
    }

    /**
     * Valida se há referência circular na hierarquia.
     */
    private void validateNoCycle(Place place, Place newParent) {
        Place current = newParent;
        while (current != null) {
            if (current.getId().equals(place.getId())) {
                throw new BusinessRuleException(
                        "Referencia circular: o local nao pode ser pai de si mesmo ou de um descendente.");
            }
            current = current.getParent();
        }
    }

    /**
     * Aplica e valida o pai e o endereço obrigatório do local.
     */
    private void applyParentAndAddress(Place place, PlaceRequest request) {
        PlaceAddressRequest a = request.address();
        if (a == null) {
            throw new BusinessRuleException("O endereco do local e obrigatorio.");
        }
        if (request.parentId() != null) {
            Place parent = findById(request.parentId());
            validateNoCycle(place, parent);
            place.setParent(parent);
        } else {
            place.setParent(null);
        }
        PlaceAddress address = place.getAddress();
        if (address == null) {
            address = new PlaceAddress();
            address.setPlace(place);
            place.setAddress(address);
        }
        address.setStreet(a.street().trim());
        address.setNumber(a.number() == null ? null : a.number().trim());
        address.setCity(a.city().trim());
        address.setState(a.state().trim());
        address.setZipCode(a.zipCode() == null ? null : a.zipCode().trim());
        place.setLatitude(request.latitude());
        place.setLongitude(request.longitude());
    }

    /**
     * Cadastra um novo lugar.
     */
    public Place create(PlaceRequest request) {
        validateNameAvailable(request.name(), null);

        Place place = new Place();

        place.setName(normalizeName(request.name()));
        place.setCidr(request.cidr().trim());

        applyParentAndAddress(place, request);

        return placeRepository.save(place);
    }

    /**
     * Atualiza um lugar existente.
     */
    public Place update(Long id, PlaceRequest request) {
        Place place = findById(id);

        validateNameAvailable(request.name(), id);
        place.setName(normalizeName(request.name()));
        place.setCidr(request.cidr().trim());

        applyParentAndAddress(place, request);

        return placeRepository.save(place);
    }

    /**
     * Lista todos os lugares cadastrados.
     */
    @Transactional(readOnly = true)
    public List<Place> findAll() {
        return placeRepository.findAll();
    }

    @Transactional(readOnly = true)
    public String fullPathFor(Place place) {
        List<String> names = new java.util.ArrayList<>();
        Place current = place.getId() == null
                ? place
                : placeRepository.findById(place.getId()).orElse(place);
        while (current != null) {
            names.add(current.getName());
            current = current.getParent();
        }
        java.util.Collections.reverse(names);
        return String.join(" › ", names);
    }

    @Transactional(readOnly = true)
    public Optional<double[]> coordinatesFor(Place place) {
        Place current = place.getId() == null
                ? place
                : placeRepository.findById(place.getId()).orElse(place);
        while (current != null) {
            if (current.getLatitude() != null && current.getLongitude() != null) {
                return Optional.of(new double[]{current.getLatitude(), current.getLongitude()});
            }
            current = current.getParent();
        }
        return Optional.empty();
    }

    @Transactional(readOnly = true)
    public boolean coordinatesAreInherited(Place place) {
        return place.getLatitude() == null && coordinatesFor(place).isPresent();
    }

    @Transactional(readOnly = true)
    public List<Device> findDevicesByPlaceIds(Collection<Long> placeIds) {
        if (placeIds.isEmpty()) {
            return List.of();
        }
        return deviceRepository.findByPlaceIdInWithCategory(placeIds);
    }

    @Transactional(readOnly = true)
    public List<Device> findDevicesByPlaceId(Long placeId) {
        return deviceRepository.findByPlaceIdInWithCategory(List.of(placeId));
    }

    public String statusFor(List<Device> devices) {
        return devices.stream().anyMatch(device ->
                        device.getStatus() == DeviceStatus.ONLINE
                                || device.getStatus() == DeviceStatus.WARNING)
                ? "ONLINE"
                : "OFFLINE";
    }

    /**
     * Remove um lugar pelo ID.
     */
    public void delete(Long id) {
        if (!placeRepository.existsById(id)) {
            throw new ResourceNotFoundException("Lugar nao encontrado com id: " + id);
        }
        if (placeRepository.existsByParentId(id)) {
            throw new BusinessRuleException("Nao e possivel remover um local que possui locais filhos.");
        }
        if (deviceRepository.existsByPlaceId(id)) {
            throw new BusinessRuleException("Nao e possivel remover um local que possui dispositivos vinculados.");
        }
        placeRepository.deleteById(id);
    }
}