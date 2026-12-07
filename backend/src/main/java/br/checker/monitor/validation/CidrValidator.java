package br.checker.monitor.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.net.InetAddress;

public class CidrValidator implements ConstraintValidator<ValidCidr, String> {
    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) {
            return true;
        }

        String[] parts = value.trim().split("/", -1);
        if (parts.length != 2 || parts[0].isBlank() || parts[1].isBlank()) {
            return false;
        }

        try {
            if (!parts[1].matches("[0-9]+")) {
                return false;
            }
            int prefix = Integer.parseInt(parts[1]);
            if (parts[0].contains(":")) {
                if (parts[0].contains("%")) {
                    return false;
                }
                InetAddress.getByName(parts[0]);
                return prefix >= 0 && prefix <= 128;
            }

            String[] octets = parts[0].split("\\.", -1);
            if (octets.length != 4 || prefix < 0 || prefix > 32) {
                return false;
            }
            for (String octet : octets) {
                if (octet.isEmpty()
                        || (octet.length() > 1 && octet.charAt(0) == '0')
                        || !octet.matches("[0-9]+")) {
                    return false;
                }
                int number = Integer.parseInt(octet);
                if (number > 255) {
                    return false;
                }
            }
            return true;
        } catch (NumberFormatException | java.net.UnknownHostException ex) {
            return false;
        }
    }
}
