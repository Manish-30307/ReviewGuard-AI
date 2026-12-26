3.1 High-level architecture
React frontend

Pages · Components · Context · Axios · React Router

FastAPI REST API

Authentication · Validation · Authorization · Routes

Business services

Products · Reviews · Imports

AI services

Sentiment · Risk · Summary · Topics


SQLAlchemy ORM

Database access and transactions

PostgreSQL

Persistent application data


3.2 Responsibilities of each layer
Frontend

Responsible for:
- Displaying data.
- Collecting user input.
- Form validation.
- Making API requests.
- Displaying charts and analytics.
- Managing authenticated sessions.
Backend

Responsible for:
- Processing API requests.
- Authentication and authorization.
- Business logic.
- Data validation.
- Database operations.
- Calling AI services.
AI engine

Responsible for:
- Sentiment classification.
- Suspicious review scoring.
- Similarity analysis.
- Text summarization.
- Product issue extraction.
Database

Responsible for:
- Storing users and organizations.
- Storing products and reviews.
- Storing AI analysis results.
- Maintaining relationships.
- Supporting analytical queries.
3.3 Important architectural decision
We will start with a modular monolithic backend, not microservices.

Why?

Because this project is initially being built by one developer. Separate microservices would add unnecessary infrastructure and deployment complexity.

We will maintain independent modules inside FastAPI, so individual components can be separated into services later if required.

For bulk CSV processing, we will initially support controlled batch processing. If processing volume demands it, we can introduce Celery and Redis as a background task system without redesigning the entire application.