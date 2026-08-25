package com.example.backend;

import java.io.IOException;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

/**
 * Serves the built Angular app that a deployment packages into {@code static/}.
 *
 * <p>Browser routes such as {@code /suppliers/3/history} exist only in Angular's
 * router. A refresh or a shared link asks the server for that path, so anything
 * that is not a real file falls back to {@code index.html} and lets Angular
 * resolve it.
 *
 * <p>API and console paths are excluded: they must keep their real responses
 * (including 404 and 401) rather than being handed an HTML page, which would
 * turn an auth failure into a confusing 200.
 *
 * <p>Controllers are matched before resource handlers, so this never shadows a
 * real endpoint. With no static content on the classpath -- the plain
 * {@code mvnw spring-boot:run} case during development -- it simply finds
 * nothing and the app is API-only.
 */
@Configuration
public class SpaResourceConfig implements WebMvcConfigurer {

    private static final String STATIC_ROOT = "classpath:/static/";
    private static final String INDEX = "/static/index.html";

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**")
                .addResourceLocations(STATIC_ROOT)
                .resourceChain(true)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(String resourcePath, Resource location) throws IOException {
                        Resource requested = location.createRelative(resourcePath);
                        if (requested.exists() && requested.isReadable()) {
                            return requested;
                        }
                        if (resourcePath.startsWith("api/") || resourcePath.startsWith("h2-console")) {
                            return null;
                        }
                        ClassPathResource index = new ClassPathResource(INDEX);
                        return index.exists() ? index : null;
                    }
                });
    }
}
