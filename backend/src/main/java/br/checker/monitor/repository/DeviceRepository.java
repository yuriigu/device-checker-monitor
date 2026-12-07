package br.checker.monitor.repository;

import br.checker.monitor.model.Device;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

/**
 * Repositório de dados para a entidade {@link Device} (tabela devices).
 *
 * <p>A classe esquelética existente foi convertida em uma {@code interface} estendendo
 * {@link JpaRepository}, assim o Spring Data JPA fornece automaticamente
 * todos os métodos CRUD padrão.
 *
 * <p>Adicionamos um método de consulta derivado (query method):
 * <ul>
 *   <li>{@code existsByIpAddress}: verifica se já existe um dispositivo com o IP informado.
 *       O Spring Data JPA interpreta o nome do método e gera a consulta SQL automaticamente.</li>
 * </ul>
 */
@Repository
public interface DeviceRepository extends JpaRepository<Device, Long> {

    /**
     * Verifica se já existe um dispositivo cadastrado com o endereço IP informado.
     * Útil para aplicar a regra de unicidade de IP antes de tentar salvar.
     *
     * @param ipAddress endereço IP a ser verificado
     * @return true se já existe um dispositivo com este IP, false caso contrário
     */
    boolean existsByIpAddress(String ipAddress);

    /**
     * Busca um dispositivo pelo endereço IP.
     * Útil na atualização para verificar se o IP já pertence a outro dispositivo.
     *
     * @param ipAddress endereço IP a ser buscado
     * @return o dispositivo com esse IP, ou null se não existir
     */
    Device findByIpAddress(String ipAddress);

    /**
     * Lista todos os dispositivos associados a um determinado local.
     *
     * @param placeId ID do local
     * @return lista de dispositivos pertencentes ao local
     */
    List<Device> findByPlaceId(Long placeId);

    boolean existsByPlaceId(Long placeId);

    @Query("SELECT d FROM Device d LEFT JOIN FETCH d.category LEFT JOIN FETCH d.place WHERE d.place.id IN :placeIds")
    List<Device> findByPlaceIdInWithCategory(@Param("placeIds") Collection<Long> placeIds);
}
