1.1 Project overview
ReviewGuard AI

Product Review Intelligence Platform


Project description

ReviewGuard AI is an AI-powered product review intelligence platform that analyzes customer feedback, detects potentially suspicious reviews, classifies customer sentiment, generates review summaries and identifies frequently reported product problems.

Primary objective

Transform unstructured customer reviews into actionable product intelligence for customers and businesses.

1.2 Target users
We will support two user roles.

Role 1: Customer

Customers use the platform to understand products before purchasing.

Responsibilities:
- Register and log in.
- Browse available products.
- View product reviews.
- Submit product reviews.
- View positive, negative and neutral sentiment statistics.
- View AI-generated review summaries.
- Explore frequently reported product problems.
Role 2: Business user

Businesses use the platform to understand customer feedback about their products.

Responsibilities:
- Register and log in.
- Create and manage products.
- Submit individual reviews or import CSV files.
- Analyze product reviews.
- View suspicious reviews.
- View sentiment analytics.
- Identify common product complaints.
- Generate product review summaries.
- Export analytical reports.
Access-control decision: Customers can view published product intelligence and submit reviews. Business users can manage only products and review datasets belonging to their organization. We will enforce these permissions in the backend, not just hide frontend buttons.
1.3 Functional requirements
We will assign unique IDs to requirements so we can test them later.
ID	Requirement
FR-01	User registration
FR-02	User authentication
FR-03	Role-based access control
FR-04	Product creation
FR-05	Product listing and searching
FR-06	Manual review submission
FR-07	CSV review upload
FR-08	Review validation and storage
FR-09	Sentiment classification
FR-10	Suspicious review detection
FR-11	Review summarization
FR-12	Product problem identification
FR-13	Product analytics dashboard
FR-14	Review filtering and pagination
FR-15	Product comparison
FR-16	Analytical report export
1.4 Non-functional requirements
These describe how well the application should work.
ID	Requirement
NFR-01	Secure authentication
NFR-02	Password hashing
NFR-03	Proper input validation
NFR-04	Responsive frontend
NFR-05	Scalable database structure
NFR-06	Efficient bulk review processing
NFR-07	Proper exception handling
NFR-08	Protected API endpoints
NFR-09	Maintainable modular architecture
NFR-10	AI analysis results must be traceable
NFR-11	Users must not access unauthorized business data
NFR-12	CSV imports must handle invalid rows safely
1.5 Business rules
These rules will govern the application.
1. Every review must belong to an existing product.
2. A product must have an owner organization.
3. Only authorized business users can manage their organization's products.
4. Reviews must be validated before being analyzed.
5. Sentiment analysis must return a sentiment label and confidence score.
6. Suspicious review detection must return a risk score and detection reasons.
7. A suspicious review is not automatically considered fraudulent.
8. Product problem identification must be based on actual review content.
9. Summary statistics must exclude failed or unprocessed reviews where appropriate.
10. Re-importing the same review must not silently create duplicates when a reliable external review identifier is available.
11. AI analysis must be versioned so results from different models can be distinguished.
12. A review's analysis status must be visible to the system.
1.6 Technology stack – final selection
We will use this stack throughout the project.
Layer	Technology
Frontend	React.js + Vite
Language	JavaScript
Styling	Tailwind CSS
Charts	Recharts
Routing	React Router
API communication	Axios
Backend	Python + FastAPI
ORM	SQLAlchemy
Migrations	Alembic
Database	PostgreSQL
Authentication	JWT + Argon2 password hashing
Sentiment model	Hugging Face Transformers
Suspicious detection	Scikit-learn
Text processing	Pandas + Python NLP libraries
Testing	Pytest
API testing	Postman
Version control	Git + GitHub