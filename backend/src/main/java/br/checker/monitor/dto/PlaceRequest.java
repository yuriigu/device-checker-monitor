package br.checker.monitor.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.AssertTrue;
import br.checker.monitor.validation.ValidCidr;

/**
 * DTO de entrada para cadastro e atualização de lugares (places).
 */
public record PlaceRequest(

    @NotBlank(message = "O nome do lugar é obrigatório")
    String name,

    Long parentId,

    @NotBlank(message = "A faixa de rede (CIDR) é obrigatória")
    @ValidCidr
    String cidr,

    @NotNull(message = "O endereço do local é obrigatório")
    @Valid
    PlaceAddressRequest address,

    @DecimalMin(value = "-90.0", message = "Latitude deve estar entre -90 e 90")
    @DecimalMax(value = "90.0", message = "Latitude deve estar entre -90 e 90")
    Double latitude,

    @DecimalMin(value = "-180.0", message = "Longitude deve estar entre -180 e 180")
    @DecimalMax(value = "180.0", message = "Longitude deve estar entre -180 e 180")
    Double longitude
) {
    @AssertTrue(message = "Latitude e longitude devem ser informadas juntas")
    public boolean isCoordinatePairValid() {
        return (latitude == null) == (longitude == null);
    }
}