# SplitMate — Smart Group Expense Management

**SplitMate** is a full-stack expense-sharing and settlement management application designed to simplify how individuals and groups manage shared expenses. It enables users to create groups, track expenses, split bills using multiple methods, calculate individual balances and simplify outstanding debts.

Built to go beyond basic expense tracking, SplitMate focuses on accurate financial calculations, optimized settlements, secure user authentication and an intuitive financial dashboard.

---

## Overview

Managing shared expenses between friends, roommates, colleagues or travel groups can quickly become complicated.

SplitMate addresses this problem by providing a centralized platform where users can:

- Organize shared expenses into groups.
- Track who paid and who owes.
- Split expenses using flexible calculation methods.
- Monitor individual and group balances.
- Record and manage settlements.
- Simplify debts to minimize unnecessary transactions.
- Analyze spending patterns through financial insights.

The goal is to make shared financial management transparent, accurate and effortless.

## Key Features

### 1. Authentication & User Management
- User registration and login.
- JWT-based authentication.
- Secure password hashing.
- Protected application routes.
- User profile management.
- Persistent authenticated sessions.

### 2. Financial Dashboard
- Overall net balance.
- Amounts owed to you.
- Amounts you owe.
- Total group expenditure.
- Recent transactions.
- Group overview.
- Spending activity visualization.
- Quick expense creation.

### 3. Group Management
- Create and manage expense-sharing groups.
- Add and manage group members.
- View group-specific expenses.
- Track individual member balances.
- Manage group information.
- Maintain group expense histories.

### 4. Expense Management
- Create, edit and delete expenses.
- Assign expense categories.
- Select the payer.
- Choose participating members.
- Add expense descriptions and notes.
- Track expense history.
- Search and filter transactions.

### 5. Flexible Expense Splitting

SplitMate is designed to support four expense distribution methods:

| Method | Description |
|---|---|
| Equal Split | Divides an expense equally among participants. |
| Exact Amounts | Assigns specific amounts to individual members. |
| Percentage Split | Distributes expenses according to percentages. |
| Share-Based Split | Calculates contributions using predefined share ratios. |

Additional considerations include unequal contributions, multiple payers, excluded participants and decimal precision.

### 6. Balance Calculation Engine

Automatically calculates individual financial positions using actual payments and expense shares.

For every expense, the system determines:
- Total amount contributed by each member.
- Individual expense responsibility.
- Net amount owed or receivable.
- Outstanding group balances.

### 7. Debt Simplification

A settlement optimization feature designed to reduce unnecessary financial transactions.

Instead of requiring multiple members to make several transfers, SplitMate calculates simplified settlement suggestions using individual net balances.

The objective is to minimize the number of transactions while preserving everyone's financial obligations.

### 8. Settlements
- View outstanding debts.
- Generate settlement suggestions.
- Record payments.
- Track partial and full settlements.
- Maintain settlement history.
- Monitor pending payments.

### 9. Financial Analytics

Planned analytics capabilities include:
- Monthly and weekly expenditure.
- Category-wise spending.
- Group-wise spending.
- Individual contribution analysis.
- Spending trends.
- Historical financial reports.

### 10. Additional Development Scope

Further planned capabilities include:
- Receipt scanning and OCR.
- Item-level bill splitting.
- Recurring expenses.
- Multi-currency support.
- Budget management.
- Financial report generation.
- In-app notifications.
- Detailed activity and audit history.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Existing frontend framework |
| Backend | Java, Spring Boot |
| Database | MySQL |
| Authentication | JSON Web Tokens (JWT) |
| API Architecture | RESTful APIs |
| Database Access | Spring Data JPA / Hibernate |
| Password Security | BCrypt |
| Development Tools | IntelliJ IDEA, VS Code |
| Database Management | MySQL Workbench |
| Version Control | Git & GitHub |

*Update the frontend framework and any other technology entries to match the final implementation.*

---

## Application Architecture

SplitMate follows a frontend-backend architecture in which the frontend communicates with the Spring Boot backend through REST APIs.

```text
                 SPLITMATE
                     |
          +----------+----------+
          |                     |
       Frontend              Backend
          |                     |
     User Interface       Spring Boot
          |                     |
     API Requests       REST Controllers
          |                     |
          +----------+----------+
                     |
               Service Layer
                     |
          +----------+----------+
          |                     |
    Business Logic        Repositories
          |                     |
    Balance Engine              |
    Debt Optimization           |
          |                     |
          +----------+----------+
                     |
                  MySQL
                  Database
```

### Core Engineering Concepts

The project focuses on implementing practical software engineering concepts, including:

- REST API development.
- Authentication and authorization.
- Relational database design.
- Object-relational mapping.
- Business logic separation.
- Financial calculation algorithms.
- Transaction management.
- Data validation.
- Error handling.
- Frontend-backend integration.

---

## Getting Started

### Prerequisites

Ensure the following are installed:

- Java Development Kit (JDK).
- Maven.
- Node.js and npm.
- MySQL Server.
- Git.

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/SplitMate.git

cd SplitMate
```

### 2. Configure the Database

Open MySQL Workbench or your preferred MySQL client.

Create the database and application user:

```sql
CREATE DATABASE splitmate;

CREATE USER 'splitmate'@'%'
IDENTIFIED BY 'splitmate_dev';

GRANT ALL PRIVILEGES ON splitmate.*
TO 'splitmate'@'%';

FLUSH PRIVILEGES;
```

Configure the database connection in the backend's application configuration.

Example:

```properties
spring.datasource.url=jdbc:mysql://localhost:3306/splitmate
spring.datasource.username=splitmate
spring.datasource.password=${DB_PASSWORD}

spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=false
```

Use environment variables for credentials rather than committing secrets to GitHub. Configure schema migrations appropriately for production.

### 3. Start the Backend

Navigate to the backend directory:

```bash
cd backend
```

Run the Spring Boot application:

```bash
./mvnw spring-boot:run
```

On Windows:

```bash
mvnw.cmd spring-boot:run
```

### 4. Start the Frontend

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

### 5. Access the Application

Open the frontend development URL displayed in your terminal.

The backend API runs on its configured Spring Boot port.

*Note: Adjust directory names and startup commands to match the actual repository structure.*

---

## Project Structure

The intended high-level organization:

```text
SplitMate/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── context/
│   │   └── assets/
│   └── package.json
│
├── backend/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/
│   │   │   │   └── .../
│   │   │   │       ├── controller/
│   │   │   │       ├── service/
│   │   │   │       ├── repository/
│   │   │   │       ├── entity/
│   │   │   │       ├── dto/
│   │   │   │       ├── security/
│   │   │   │       └── exception/
│   │   │   └── resources/
│   │   └── test/
│   └── pom.xml
│
├── .gitignore
└── README.md
```

*The directory structure is illustrative and should be aligned with the actual project.*

---

## Security Considerations

SplitMate is designed with the following security principles:

- Password hashing instead of plaintext password storage.
- JWT-based authentication.
- Protected API endpoints.
- User-specific data authorization.
- Server-side validation.
- Secure handling of database credentials.
- Controlled access to group and expense information.

---

## Future Improvements

| Feature | Objective |
|---|---|
| Receipt OCR | Extract expense information from uploaded receipts. |
| Item-Level Splitting | Assign individual bill items to group members. |
| Recurring Expenses | Automate repetitive expense creation. |
| Multi-Currency | Support international expense sharing. |
| Budget Management | Set and monitor spending limits. |
| Advanced Analytics | Provide deeper financial insights. |
| Notifications | Improve group communication and payment reminders. |
| PDF Reports | Generate downloadable financial statements. |

---

## Why SplitMate?

SplitMate is more than a basic expense tracker. It combines financial management with backend business logic and algorithmic problem-solving.

Its development provides practical exposure to:

- Full-stack application development.
- Java and Spring Boot.
- RESTful API architecture.
- MySQL database management.
- JWT authentication.
- Financial algorithms.
- Debt optimization.
- Data consistency and transaction management.
- Modern frontend development.

The project aims to demonstrate how real-world financial problems can be translated into reliable software solutions.

---

## Author

**Vyash**

Computer Science Engineering Student | Full-Stack Developer

- GitHub: [@vyash-2214](https://github.com/vyash-2214)
- LinkedIn: [Profile](https://www.linkedin.com/in/s-vyash/)

---

**SplitMate — Split expenses, simplify settlements, stay financially balanced.**
