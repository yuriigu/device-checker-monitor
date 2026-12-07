package br.checker.monitor.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = CidrValidator.class)
public @interface ValidCidr {
    String message() default "CIDR inválido (ex.: 192.168.0.0/24)";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
