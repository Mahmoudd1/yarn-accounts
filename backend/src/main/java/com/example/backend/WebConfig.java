package com.example.backend;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * CORS is configured once in {@code SecurityConfig} as a
 * {@link org.springframework.web.cors.CorsConfigurationSource} bean, which both
 * the Spring Security filter chain and Spring MVC pick up. Declaring it here as
 * well would emit duplicate Access-Control headers.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {
}
