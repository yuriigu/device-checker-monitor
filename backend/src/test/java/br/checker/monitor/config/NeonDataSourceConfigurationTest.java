package br.checker.monitor.config;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class NeonDataSourceConfigurationTest {

    @Test
    void convertsNeonUrlToJdbcUrlAndSeparatesCredentials() {
        NeonDataSourceConfiguration.JdbcConnection connection =
                NeonDataSourceConfiguration.toJdbcConnection(
                        "postgresql://device_user:p%40ss%3Aword@ep-example-pooler.us-east-2.aws.neon.tech/device"
                                + "?sslmode=require&channel_binding=require");

        assertEquals(
                "jdbc:postgresql://ep-example-pooler.us-east-2.aws.neon.tech/device"
                        + "?sslmode=require&channelBinding=require",
                connection.url());
        assertEquals("device_user", connection.username());
        assertEquals("p@ss:word", connection.password());
    }
}
