# Builds the Angular app and the Spring Boot API into one image that serves both
# from a single origin. Same origin means no CORS and no third-party-cookie
# problems: the browser talks to one host, and /api is just a path on it.

# --- 1. Build the frontend ----------------------------------------------------
FROM node:22-alpine AS frontend
WORKDIR /build
# Copy manifests first so `npm ci` is cached until dependencies actually change.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npx ng build --configuration production

# --- 2. Build the backend, with the frontend bundled in -----------------------
FROM maven:3.9-eclipse-temurin-25 AS backend
WORKDIR /build
COPY backend/pom.xml ./
RUN mvn -q -B dependency:go-offline
COPY backend/src ./src
# Spring Boot serves anything under static/ from the classpath root.
COPY --from=frontend /build/dist/frontend/browser/ ./src/main/resources/static/
RUN mvn -q -B clean package -DskipTests

# --- 3. Runtime ---------------------------------------------------------------
FROM eclipse-temurin:25-jre-alpine AS runtime
WORKDIR /app

# Never run the application as root.
RUN addgroup -S app && adduser -S -G app app
COPY --from=backend /build/target/*.jar app.jar
RUN chown -R app:app /app
USER app

# MaxRAMPercentage is the share of the *container* limit the heap may reach.
# The rest is not spare -- metaspace, code cache, thread stacks and direct
# buffers all live outside the heap and add up to roughly 250 MB for this app.
# At 75% of a 768m limit only ~190 MB is left for them, and going over means
# the kernel kills the JVM with no OutOfMemoryError to explain it. 65% leaves
# real headroom; raise it only alongside a larger APP_MEMORY_LIMIT.
ENV SPRING_PROFILES_ACTIVE=prod \
    PORT=8080 \
    JAVA_OPTS="-XX:MaxRAMPercentage=65"

EXPOSE 8080

# Shell form on purpose: ${PORT} is expanded at runtime, so the probe follows the
# port the app actually binds. Hardcoding 8080 here would mark the container
# permanently unhealthy whenever PORT is overridden -- a restart loop under an
# orchestrator, while the app itself is fine.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD wget -qO- "http://localhost:${PORT}/api/health" || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
