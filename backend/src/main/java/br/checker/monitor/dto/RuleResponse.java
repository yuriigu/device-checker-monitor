package br.checker.monitor.dto;

//DTO para responsta do cadastro de Regra (Rule)
import br.checker.monitor.enums.RuleSeverity;

public record RuleResponse(
        Long id,
        String name,
        String occurrence,
        RuleSeverity severity,
        String requester,
        boolean applyToAll
) {

}