# Build stage
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Restore with project files first for better layer caching.
COPY DevTrack.sln ./
COPY DevTrack.Domain/DevTrack.Domain.csproj DevTrack.Domain/
COPY DevTrack.Application/DevTrack.Application.csproj DevTrack.Application/
COPY DevTrack.Infrastructure/DevTrack.Infrastructure.csproj DevTrack.Infrastructure/
COPY DevTrack.API/DevTrack.API.csproj DevTrack.API/
COPY DevTrack.Tests/DevTrack.Tests.csproj DevTrack.Tests/
RUN dotnet restore DevTrack.sln

# Copy everything and publish the API project.
COPY . .
RUN dotnet publish DevTrack.API/DevTrack.API.csproj \
    --configuration Release \
    --output /app/publish \
    --no-restore

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app

# curl is used by the docker-compose healthcheck.
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/publish .

EXPOSE 80
ENTRYPOINT ["dotnet", "DevTrack.API.dll"]
