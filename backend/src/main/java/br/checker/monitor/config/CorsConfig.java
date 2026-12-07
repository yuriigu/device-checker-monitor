package br.checker.monitor.config;

import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

/**
 * Configuracao de CORS (Cross-Origin Resource Sharing).
 *
 * <p>Libera requisicoes HTTP originadas do frontend Angular rodando em http://localhost:4200.
 * Sem essa configuracao, o navegador bloquearia requisicoes do frontend para o backend
 * por politica de mesma origem (Same-Origin Policy).
 *
 * <p>O filtro CORS intercepta requisicoes OPTIONS (preflight) e adiciona os cabeçalhos
 * Access-Control-Allow-*, permitindo que o navegador execute requisicoes reais.
 */
@Configuration
public class CorsConfig {

    /**
     * Allows Vercel production/preview deployments and local development origins.
     */
    @Bean
    public CorsFilter corsFilter() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.of(
                "https://*.vercel.app",
                "http://localhost:*",
                "http://127.0.0.1:*"));
        config.addAllowedMethod("*");
        config.addAllowedHeader("*");
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);

        return new CorsFilter(source);
    }
}