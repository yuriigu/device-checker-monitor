package br.checker.monitor.config;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class CorsConfigTest {

    @Test
    void allowsVercelPreviewPreflightAndRejectsUnlistedOrigins() throws Exception {
        var filter = new CorsConfig().corsFilter();
        var allowedRequest = new MockHttpServletRequest("OPTIONS", "/api/auth/login");
        allowedRequest.addHeader("Origin", "https://preview-git-feature-team.vercel.app");
        allowedRequest.addHeader("Access-Control-Request-Method", "POST");
        allowedRequest.addHeader("Access-Control-Request-Headers", "content-type,authorization");
        var allowedResponse = new MockHttpServletResponse();

        filter.doFilter(allowedRequest, allowedResponse, new MockFilterChain());

        assertEquals(200, allowedResponse.getStatus());
        assertEquals(
                "https://preview-git-feature-team.vercel.app",
                allowedResponse.getHeader("Access-Control-Allow-Origin"));
        assertEquals("true", allowedResponse.getHeader("Access-Control-Allow-Credentials"));

        var rejectedRequest = new MockHttpServletRequest("OPTIONS", "/api/auth/login");
        rejectedRequest.addHeader("Origin", "https://attacker.example");
        rejectedRequest.addHeader("Access-Control-Request-Method", "POST");
        var rejectedResponse = new MockHttpServletResponse();

        filter.doFilter(rejectedRequest, rejectedResponse, new MockFilterChain());

        assertEquals(403, rejectedResponse.getStatus());
        assertEquals(null, rejectedResponse.getHeader("Access-Control-Allow-Origin"));
    }
}
