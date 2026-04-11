# Build stage
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /app

COPY . ./

RUN if [ -f DevTrack.sln ]; then \
        dotnet restore DevTrack.sln; \
    elif [ -f backend/DevTrack.sln ]; then \
        dotnet restore backend/DevTrack.sln; \
    else \
        echo "Unable to find DevTrack.sln in the Docker build context." && exit 1; \
    fi

RUN if [ -f DevTrack.API/DevTrack.API.csproj ]; then \
        dotnet publish DevTrack.API/DevTrack.API.csproj -c Release -o /out; \
    elif [ -f backend/DevTrack.API/DevTrack.API.csproj ]; then \
        dotnet publish backend/DevTrack.API/DevTrack.API.csproj -c Release -o /out; \
    else \
        echo "Unable to find DevTrack.API.csproj in the Docker build context." && exit 1; \
    fi

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app

COPY --from=build /out .

ENTRYPOINT ["dotnet", "DevTrack.API.dll"]
