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

ENV SPRING_PROFILES_ACTIVE=prod \
    PORT=8080 \
    JAVA_OPTS="-XX:MaxRAMPercentage=75"

EXPOSE 8080

# The API health endpoint is public, so it doubles as the container health check.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD wget -qO- http://localhost:8080/api/health || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
