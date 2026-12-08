package br.checker.monitor;

import br.checker.monitor.config.JwtService;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class CoreOperationsE2ETest {

    @Container
    private static final PostgreSQLContainer POSTGRES =
            new PostgreSQLContainer("postgres:15-alpine");

    @DynamicPropertySource
    static void configureIsolatedDatabase(DynamicPropertyRegistry registry) {
        registry.add("DATABASE_URL", () -> "");
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.flyway.enabled", () -> true);
        registry.add("jwt.secret", () -> "integration-test-signing-key-that-is-at-least-32-bytes");
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private JwtService jwtService;

    private String authorization;

    @BeforeEach
    void authenticateRequests() {
        authorization = "Bearer " + jwtService.generateToken("e2e-admin@checker.local", "ADMIN");
    }

    @Test
    void createPlaceThroughHttpPersistsNormalizedAddressAndCoordinates() throws Exception {
        String name = "E2E Place " + UUID.randomUUID();
        String cidr = "10.254.0.0/16";

        mockMvc.perform(post("/api/places")
                        .header(HttpHeaders.AUTHORIZATION, authorization)
                        .contentType(APPLICATION_JSON)
                        .content(placeRequest(name, cidr)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value(name))
                .andExpect(jsonPath("$.cidr").value(cidr))
                .andExpect(jsonPath("$.address.city").value("Curitiba"))
                .andExpect(jsonPath("$.latitude").value(-25.4))
                .andExpect(jsonPath("$.longitude").value(-49.2));

        assertEquals(name, jdbcTemplate.queryForObject(
                "SELECT name FROM places WHERE name = ?", String.class, name));
        assertEquals("Rua E2E", jdbcTemplate.queryForObject(
                """
                SELECT pa.street
                FROM places_address pa
                JOIN places p ON p.id = pa.id
                WHERE p.name = ?
                """, String.class, name));
        assertEquals(cidr, jdbcTemplate.queryForObject(
                "SELECT cidr FROM places WHERE name = ?", String.class, name));
    }

    @Test
    void createDeviceThroughHttpPersistsDeviceAndRoleAndRejectsDuplicateIp() throws Exception {
        String placeName = "E2E Device Place " + UUID.randomUUID();
        long placeId = createPlace(placeName);
        long brandId = jdbcTemplate.queryForObject(
                "SELECT id FROM brands WHERE name = 'Dell'", Long.class);
        long roleId = jdbcTemplate.queryForObject(
                "SELECT id FROM roles WHERE name = 'ADMIN'", Long.class);
        String ipAddress = uniqueIpAddress();
        String macAddress = "02:00:00:" + UUID.randomUUID().toString().replace("-", "").substring(0, 6);
        String expectedMac = macAddress.replace(":", "").toUpperCase(java.util.Locale.ROOT);
        String request = deviceRequest(
                "E2E Device " + UUID.randomUUID(), brandId, placeId, roleId, ipAddress, macAddress);

        mockMvc.perform(post("/api/devices")
                        .header(HttpHeaders.AUTHORIZATION, authorization)
                        .contentType(APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.brandName").value("Dell"))
                .andExpect(jsonPath("$.placeName").value(placeName))
                .andExpect(jsonPath("$.macAddress").value(expectedMac))
                .andExpect(jsonPath("$.deviceRoles[0].roleName").value("ADMIN"));

        assertEquals(expectedMac, jdbcTemplate.queryForObject(
                "SELECT mac_address FROM devices WHERE ip_address = ?", String.class, ipAddress));
        assertEquals(1, jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM devices_roles dr
                JOIN devices d ON d.id = dr.id_device
                WHERE d.ip_address = ? AND dr.id_role = ?
                """, Integer.class, ipAddress, roleId));

        mockMvc.perform(post("/api/devices")
                        .header(HttpHeaders.AUTHORIZATION, authorization)
                        .contentType(APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "Ja existe um dispositivo cadastrado com o IP: " + ipAddress));

        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM devices WHERE ip_address = ?", Integer.class, ipAddress));
    }

    @Test
    void deleteDeviceKeepsRowAndHidesItFromHttpReads() throws Exception {
        String placeName = "E2E Soft Delete Device Place " + UUID.randomUUID();
        long placeId = createPlace(placeName);
        long brandId = jdbcTemplate.queryForObject(
                "SELECT id FROM brands WHERE name = 'Dell'", Long.class);
        long roleId = jdbcTemplate.queryForObject(
                "SELECT id FROM roles WHERE name = 'ADMIN'", Long.class);
        String ipAddress = uniqueIpAddress();
        String macAddress = "02:00:00:" + UUID.randomUUID().toString().replace("-", "").substring(0, 6);
        mockMvc.perform(post("/api/devices")
                        .header(HttpHeaders.AUTHORIZATION, authorization)
                        .contentType(APPLICATION_JSON)
                        .content(deviceRequest(
                                "E2E Soft Delete Device", brandId, placeId, roleId, ipAddress, macAddress)))
                .andExpect(status().isCreated());

        long deviceId = jdbcTemplate.queryForObject(
                "SELECT id FROM devices WHERE ip_address = ?", Long.class, ipAddress);

        mockMvc.perform(delete("/api/devices/{id}", deviceId)
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isNoContent());

        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM devices WHERE id = ?", Integer.class, deviceId));
        assertNotNull(jdbcTemplate.queryForObject(
                "SELECT deleted_at FROM devices WHERE id = ?", java.sql.Timestamp.class, deviceId));
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM devices_roles WHERE id_device = ?", Integer.class, deviceId));
        String devices = mockMvc.perform(get("/api/devices")
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        assertFalse(devices.contains(ipAddress));
        mockMvc.perform(get("/api/devices/{id}", deviceId)
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteUserKeepsRowAndHidesItFromHttpReads() throws Exception {
        String email = "e2e-" + UUID.randomUUID() + "@checker.local";
        String name = "E2E User " + UUID.randomUUID();
        mockMvc.perform(post("/api/user")
                        .header(HttpHeaders.AUTHORIZATION, authorization)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "%s",
                                  "email": "%s",
                                  "password": "SenhaE2e1@",
                                  "role": "ADMIN"
                                }
                                """.formatted(name, email)))
                .andExpect(status().isCreated());

        long userId = jdbcTemplate.queryForObject(
                "SELECT id FROM users WHERE email = ?", Long.class, email);

        mockMvc.perform(delete("/api/user/{id}", userId)
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isNoContent());

        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM users WHERE id = ?", Integer.class, userId));
        assertNotNull(jdbcTemplate.queryForObject(
                "SELECT deleted_at FROM users WHERE id = ?", java.sql.Timestamp.class, userId));
        String users = mockMvc.perform(get("/api/user")
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        assertFalse(users.contains(email));
        mockMvc.perform(get("/api/user/{id}", userId)
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteRuleKeepsRowAndHidesItFromHttpReads() throws Exception {
        String name = "E2E Soft Delete Rule " + UUID.randomUUID();
        mockMvc.perform(post("/api/rules")
                        .header(HttpHeaders.AUTHORIZATION, authorization)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "%s",
                                  "occurrence": "CPU acima de 90 por cento",
                                  "severity": "CRITICO",
                                  "requester": "Equipe E2E",
                                  "applyToAll": true
                                }
                                """.formatted(name)))
                .andExpect(status().isCreated());

        long ruleId = jdbcTemplate.queryForObject(
                "SELECT id FROM rules WHERE name = ?", Long.class, name);

        mockMvc.perform(delete("/api/rules/{id}", ruleId)
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isNoContent());

        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM rules WHERE id = ?", Integer.class, ruleId));
        assertNotNull(jdbcTemplate.queryForObject(
                "SELECT deleted_at FROM rules WHERE id = ?", java.sql.Timestamp.class, ruleId));
        String rules = mockMvc.perform(get("/api/rules")
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        assertFalse(rules.contains(name));
        mockMvc.perform(get("/api/rules/{id}", ruleId)
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isNotFound());
    }

    @Test
    void deletePlaceKeepsRowAndAddressAndHidesItFromHttpReads() throws Exception {
        String name = "E2E Soft Delete Place " + UUID.randomUUID();
        long placeId = createPlace(name);

        mockMvc.perform(delete("/api/places/{id}", placeId)
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isNoContent());

        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM places WHERE id = ?", Integer.class, placeId));
        assertNotNull(jdbcTemplate.queryForObject(
                "SELECT deleted_at FROM places WHERE id = ?", java.sql.Timestamp.class, placeId));
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM places_address WHERE id = ?", Integer.class, placeId));
        String places = mockMvc.perform(get("/api/places")
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        assertFalse(places.contains(name));
        mockMvc.perform(get("/api/places/{id}", placeId)
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isNotFound());
    }

    private long createPlace(String name) throws Exception {
        mockMvc.perform(post("/api/places")
                        .header(HttpHeaders.AUTHORIZATION, authorization)
                        .contentType(APPLICATION_JSON)
                        .content(placeRequest(name, "10.253.0.0/16")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value(name));
        return jdbcTemplate.queryForObject(
                "SELECT id FROM places WHERE name = ?", Long.class, name);
    }

    private String placeRequest(String name, String cidr) throws Exception {
        return """
                {
                  "name": "%s",
                  "cidr": "%s",
                  "address": {
                    "street": "Rua E2E",
                    "number": "10",
                    "city": "Curitiba",
                    "state": "PR",
                    "zipCode": "80000-000"
                  },
                  "latitude": -25.4,
                  "longitude": -49.2
                }
                """.formatted(name, cidr);
    }

    private String deviceRequest(
            String name, long brandId, long placeId, long roleId, String ipAddress, String macAddress)
            throws Exception {
        return """
                {
                  "name": "%s",
                  "idBrand": %d,
                  "ipAddress": "%s",
                  "macAddress": "%s",
                  "idPlace": %d,
                  "deviceRoles": [{
                    "idRole": %d,
                    "timeStart": "08:00:00",
                    "timeEnd": "18:00:00",
                    "active": true
                  }]
                }
                """.formatted(name, brandId, ipAddress, macAddress, placeId, roleId);
    }

    private String uniqueIpAddress() {
        int thirdOctet = Math.floorMod(UUID.randomUUID().hashCode(), 254) + 1;
        int fourthOctet = Math.floorMod(UUID.randomUUID().hashCode(), 254) + 1;
        return "10.252." + thirdOctet + "." + fourthOctet;
    }
}
