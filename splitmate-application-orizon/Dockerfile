FROM node:20-alpine AS frontend-build
WORKDIR /workspace/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM maven:3.9.9-eclipse-temurin-17 AS backend-build
WORKDIR /workspace
COPY backend/pom.xml backend/pom.xml
RUN mvn -f backend/pom.xml dependency:go-offline
COPY backend/ backend/
COPY --from=frontend-build /workspace/frontend/dist backend/src/main/resources/static/
RUN mvn -f backend/pom.xml package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=backend-build /workspace/backend/target/*.jar app.jar
ENV PORT=3000
EXPOSE 3000
ENTRYPOINT ["sh", "-c", "exec java -jar /app/app.jar"]
