# DevTrack 🚀

> **A job application tracking system that helps developers manage their job search — built with ASP.NET Core 8, PostgreSQL, and Clean Architecture.**

---

## 📌 What is DevTrack?

DevTrack is a backend-first job application tracker designed for developers. It aggregates job listings from external APIs (Remotive), lets users save interesting positions, and tracks application progress through every stage — from first glance to offer.

**Core Goals:**
- 🔍 Discover remote developer jobs from external sources (Remotive API)
- 💾 Save and organise job listings
- 📊 Track application status (Saved → Applied → Interview → Offer / Rejected)
- 🔐 Secure, per-user data with JWT authentication

---

## 🏗️ Architecture

DevTrack follows **Clean Architecture**:

```
DevTrack.API          → HTTP layer (Controllers, DTOs, Swagger)
DevTrack.Application  → Business logic (Services, Interfaces)
DevTrack.Domain       → Core entities and enums
DevTrack.Infrastructure → Data access (EF Core, Repositories, JWT)
```

**Data flow:**
```
Controller → Service → Repository / Provider
```

- Services orchestrate business logic only
- Repositories handle all database operations
- Providers (planned) handle external API calls
- Raw API models are always mapped to internal DTOs before use

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | ASP.NET Core 8.0 |
| Language | C# 12 |
| Database | PostgreSQL |
| ORM | Entity Framework Core 8.0 |
| Authentication | JWT (Bearer tokens) |
| Password Hashing | BCrypt.Net-Next |
| API Docs | Swagger / Swashbuckle |
| External Jobs API | Remotive (planned) |
| Frontend | Planned (devtrack-web) |

---

## ✅ What Has Been Built

### 🔐 Authentication (Complete)
- **POST `/api/v1/auth/register`** — Register a new user (email + password)
  - Password validated (min 6 characters), hashed with BCrypt before storage
  - Returns a JWT token on success
- **POST `/api/v1/auth/login`** — Authenticate existing user
  - Verifies BCrypt password hash
  - Returns a JWT token on success
- JWT tokens include `NameIdentifier` and `Email` claims
- Token expiry: 60 minutes (configurable)

### 🗄️ Database (Complete)
- PostgreSQL database with EF Core migrations applied
- **Users** table — stores credentials
- **Jobs** table — stores job listings (from external sources)
- **SavedJobs** table — links users to saved job listings
- **Applications** table — tracks application status per user per job
- All FK relationships with cascade-delete configured

### 📐 Domain Model (Complete)
- `User` entity with email, password hash, and timestamps
- `Job` entity with title, company, location, salary, URL, external source ID
- `SavedJob` join entity linking Users ↔ Jobs
- `Application` entity with `ApplicationStatus` enum:
  ```
  Saved → Applied → Interview → Offer / Rejected
  ```

### 🏛️ Infrastructure (Complete)
- `AppDbContext` — EF Core context with full model configuration
- `UserRepository` — `AddAsync` / `GetByEmailAsync`
- `JwtTokenService` — Generates signed HS256 JWT tokens
- Dependency Injection wiring for all services and repositories

### ⚙️ API Configuration (Complete)
- Swagger UI with JWT Bearer security scheme
- `appsettings.json` for database connection string and JWT settings
- Clean Architecture dependency injection setup across all layers

---

## 🔜 Planned Features

| Feature | Status |
|---------|--------|
| Job search via Remotive API | 🔜 Planned |
| Save / unsave jobs | 🔜 Planned |
| List saved jobs for a user | 🔜 Planned |
| Create / update application | 🔜 Planned |
| List applications with status filter | 🔜 Planned |
| Frontend (React / Next.js) | 🔜 Planned |
| Error handling middleware | 🔜 Planned |
| Comprehensive test suite | 🔜 Planned |

---

## 🚀 Getting Started

### Prerequisites

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [PostgreSQL](https://www.postgresql.org/) (running locally or via Docker)

### 1. Clone the repository

```bash
git clone https://github.com/Abhinandan789/DevTrack.git
cd DevTrack
```

### 2. Configure the database

Edit `backend/DevTrack.API/appsettings.json` and update the connection string:

```json
"ConnectionStrings": {
  "DefaultConnection": "Host=localhost;Port=5432;Database=devtrack;Username=postgres;Password=<your_password>"
}
```

### 3. Apply database migrations

```bash
cd backend
dotnet ef database update --project DevTrack.Infrastructure --startup-project DevTrack.API
```

### 4. Run the API

```bash
dotnet run --project DevTrack.API
```

The API will start at `http://localhost:5165`.  
Swagger UI is available at `http://localhost:5165/swagger`.

---

## 📡 API Reference

Base URL: `http://localhost:5165/api/v1`

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/auth/register` | Register a new user |
| `POST` | `/auth/login` | Login and receive JWT |

#### Register

```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "token": "<JWT token>"
}
```

#### Login

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "token": "<JWT token>"
}
```

---

## 📁 Project Structure

```
DevTrack/
├── backend/
│   ├── DevTrack.sln
│   ├── DevTrack.API/               # Web API – controllers, startup, config
│   │   ├── Controllers/Auth/
│   │   ├── Program.cs
│   │   └── appsettings.json
│   ├── DevTrack.Application/       # Business logic – services, interfaces, DTOs
│   │   ├── DTOs/Auth/
│   │   ├── Interfaces/
│   │   └── Services/Auth/
│   ├── DevTrack.Domain/            # Core domain – entities, enums
│   │   ├── Entities/
│   │   └── Enums/
│   └── DevTrack.Infrastructure/    # Data access – EF Core, repositories, JWT
│       ├── Data/
│       ├── Migrations/
│       ├── Repositories/
│       └── Services/Auth/
├── frontend/
│   └── devtrack-web/               # Frontend (placeholder – coming soon)
├── docs/                           # Documentation (coming soon)
└── README.md
```

---

## 🤝 Contributing

This project follows Clean Architecture principles. Before contributing, please read the [coding instructions](.github/instructions/devtrack.instructions.md):

- Follow the **Controller → Service → Repository** flow
- Never call `HttpClient` directly inside services
- All DB operations must call `SaveChangesAsync`
- Always use `CancellationToken` in async methods
- Map external API models to internal DTOs before use
- Keep commits small and meaningful

---

## 📄 License

This project is currently unlicensed. All rights reserved.
