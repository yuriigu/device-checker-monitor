package br.checker.monitor.config;

import com.zaxxer.hikari.HikariDataSource;
import java.net.URI;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Conditional;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Condition;
import org.springframework.context.annotation.ConditionContext;
import org.springframework.core.env.Environment;
import org.springframework.core.type.AnnotatedTypeMetadata;

@Configuration(proxyBeanMethods = false)
public class NeonDataSourceConfiguration {

    @Bean
    @Conditional(DatabaseUrlPresentCondition.class)
    @ConfigurationProperties("spring.datasource.hikari")
    HikariDataSource neonDataSource(Environment environment) {
        JdbcConnection connection = toJdbcConnection(environment.getRequiredProperty("DATABASE_URL"));
        HikariDataSource dataSource = new HikariDataSource();
        dataSource.setJdbcUrl(connection.url());
        dataSource.setUsername(connection.username());
        dataSource.setPassword(connection.password());
        return dataSource;
    }

    static JdbcConnection toJdbcConnection(String databaseUrl) {
        URI uri = URI.create(databaseUrl);
        if (!"postgresql".equalsIgnoreCase(uri.getScheme()) && !"postgres".equalsIgnoreCase(uri.getScheme())) {
            throw new IllegalArgumentException("DATABASE_URL must use the postgresql scheme");
        }

        String userInfo = uri.getUserInfo();
        int credentialSeparator = userInfo == null ? -1 : userInfo.indexOf(':');
        String authority = uri.getRawAuthority();
        int hostSeparator = authority == null ? -1 : authority.lastIndexOf('@');
        if (credentialSeparator < 1 || hostSeparator < 0 || uri.getRawPath() == null) {
            throw new IllegalArgumentException("DATABASE_URL must include credentials, a host, and a database name");
        }

        String query = uri.getRawQuery();
        if (query != null) {
            query = query.replace("channel_binding=", "channelBinding=");
        }

        String jdbcUrl = "jdbc:postgresql://" + authority.substring(hostSeparator + 1) + uri.getRawPath();
        if (query != null && !query.isEmpty()) {
            jdbcUrl += "?" + query;
        }

        return new JdbcConnection(
                jdbcUrl,
                userInfo.substring(0, credentialSeparator),
                userInfo.substring(credentialSeparator + 1));
    }

    record JdbcConnection(String url, String username, String password) {}

    static class DatabaseUrlPresentCondition implements Condition {

        @Override
        public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
            String databaseUrl = context.getEnvironment().getProperty("DATABASE_URL");
            return databaseUrl != null && !databaseUrl.isBlank();
        }
    }
}
