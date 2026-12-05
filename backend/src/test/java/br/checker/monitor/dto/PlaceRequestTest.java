package br.checker.monitor.dto;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertTrue;

class PlaceRequestTest {

    @Test
    void requiredFieldsRejectNullOrBlankValues() {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            PlaceRequest request = new PlaceRequest(
                    " ",
                    null,
                    "",
                    new PlaceAddressRequest(" ", null, "", " ", null),
                    null,
                    null);

            Set<String> invalidFields = validator.validate(request).stream()
                    .map(violation -> violation.getPropertyPath().toString())
                    .collect(java.util.stream.Collectors.toSet());

            assertTrue(invalidFields.containsAll(Set.of(
                    "name",
                    "cidr",
                    "address.street",
                    "address.city",
                    "address.state")));
        }
    }

    @Test
    void validParentLocationWithAddressAndCidrPassesValidation() {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            PlaceRequest request = new PlaceRequest(
                    "Sala de servidores",
                    1L,
                    "10.0.1.0/24",
                    new PlaceAddressRequest("Rua A", "10", "Curitiba", "PR", "80000-000"),
                    -25.4,
                    -49.2);

            assertTrue(validator.validate(request).isEmpty());
        }
    }

    @Test
    void acceptsValidIpv6CidrAndRejectsInvalidPrefix() {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            PlaceRequest ipv6Request = new PlaceRequest(
                    "IPv6", null, "2001:db8::/32",
                    new PlaceAddressRequest("Rua A", null, "Curitiba", "PR", null), null, null);
            PlaceRequest invalidRequest = new PlaceRequest(
                    "Inválido", null, "2001:db8::/129",
                    new PlaceAddressRequest("Rua A", null, "Curitiba", "PR", null), null, null);

            assertTrue(validator.validate(ipv6Request).isEmpty());
            assertTrue(validator.validate(invalidRequest).stream()
                    .anyMatch(violation -> violation.getPropertyPath().toString().equals("cidr")));
        }
    }

    @Test
    void addressIsRequired() {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            PlaceRequest request = new PlaceRequest("Matriz", null, "10.0.0.0/16", null, null, null);

            assertTrue(validator.validate(request).stream()
                    .anyMatch(violation -> violation.getPropertyPath().toString().equals("address")));
        }
    }

    @Test
    void coordinatesMustBeProvidedAsAPair() {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            PlaceRequest request = new PlaceRequest(
                    "Matriz",
                    null,
                    "10.0.0.0/16",
                    new PlaceAddressRequest("Rua A", null, "Curitiba", "PR", null),
                    -25.4,
                    null);

            assertTrue(validator.validate(request).stream()
                    .anyMatch(violation -> violation.getPropertyPath().toString().contains("coordinatePair")));
        }
    }
}
