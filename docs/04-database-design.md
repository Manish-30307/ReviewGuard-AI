We need a database that supports customers, businesses, multiple products, thousands of reviews and AI analysis results.
4.1 Database name
reviewguard_db


Database: PostgreSQL.

ORM: SQLAlchemy.

Migration tool: Alembic.
4.2 Database entities
We will initially create eight tables.
Table	Purpose
users	Stores user accounts
organizations	Stores business organizations
organization_memberships	Connects users to organizations
products	Stores products
reviews	Stores product reviews
review_analyses	Stores AI review analysis
review_aspects	Stores product feature sentiment
csv_imports	Stores CSV upload records
We will also add product-level summaries in the later implementation when we design the summarization storage.
4.3 Entity relationship diagram
#chatgpt-mermaid-_r_31r_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_31r_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_31r_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_31r_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-_r_31r_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-_r_31r_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_31r_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_31r_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_31r_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_31r_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_31r_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_31r_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_31r_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-_r_31r_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-_r_31r_ p{margin:0;}#chatgpt-mermaid-_r_31r_ .entityBox{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_31r_ .relationshipLabelBox{fill:rgb(48, 48, 48);opacity:0.7;background-color:rgb(48, 48, 48);}#chatgpt-mermaid-_r_31r_ .relationshipLabelBox rect{opacity:0.5;}#chatgpt-mermaid-_r_31r_ .labelBkg{background-color:rgba(48, 48, 48, 0.5);}#chatgpt-mermaid-_r_31r_ .edgeLabel{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-_r_31r_ .edgeLabel .label rect{fill:rgb(0, 0, 0);}#chatgpt-mermaid-_r_31r_ .edgeLabel .label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-_r_31r_ .edgeLabel .label{fill:rgb(31, 78, 148);font-size:14px;}#chatgpt-mermaid-_r_31r_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-_r_31r_ .edge-pattern-dashed{stroke-dasharray:8,8;}#chatgpt-mermaid-_r_31r_ .node rect,#chatgpt-mermaid-_r_31r_ .node circle,#chatgpt-mermaid-_r_31r_ .node ellipse,#chatgpt-mermaid-_r_31r_ .node polygon{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_31r_ .relationshipLine{stroke:rgb(175, 175, 175);stroke-width:1px;fill:none;}#chatgpt-mermaid-_r_31r_ .marker{fill:none!important;stroke:rgb(175, 175, 175)!important;stroke-width:1;}#chatgpt-mermaid-_r_31r_ [data-look=neo].labelBkg{background-color:rgba(48, 48, 48, 0.5);}#chatgpt-mermaid-_r_31r_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_31r_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_31r_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_31r_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_31r_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_31r_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_31r_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_31r_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_31r_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_31r_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_31r_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_31r_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_31r_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_31r_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_31r_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_31r_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_31r_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_31r_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}USERSintidPKstringfull_namestringemailUKstringpassword_hashstringroledatetimecreated_atORGANIZATION_MEMBERSHIPSintidPKintuser_idFKintorganization_idFKstringmembership_roleORGANIZATIONSintidPKstringnamedatetimecreated_atPRODUCTSintidPKintorganization_idFKstringnamestringcategorystringbrandstringskustringstatusREVIEWSintidPKintproduct_idFKintsubmitted_byFKintorganization_idFKstringsourcestringtitletextcontentintratingdatetimereview_dateREVIEW_ANALYSESintidPKintreview_idFKstringsentimentfloatconfidenceintrisk_scorestringrisk_levelstringmodel_versionREVIEW_ASPECTSintidPKintanalysis_idFKstringaspectstringsentimentfloatconfidenceCSV_IMPORTSintidPKintorganization_idFKintuploaded_byFKstringfilenamestringstatusinttotal_rowsintsuccessful_rowsintfailed_rowshascontainsownssubmitsreceivesimportsanalyzedcontainsuploadsperforms





4.4 Table-level specifications
Table 1: users
Column	Type	Constraint
id	BIGINT	Primary key
full_name	VARCHAR(150)	NOT NULL
email	VARCHAR(255)	UNIQUE, NOT NULL
password_hash	VARCHAR(255)	NOT NULL
role	VARCHAR(30)	NOT NULL
is_active	BOOLEAN	DEFAULT TRUE
created_at	TIMESTAMPTZ	NOT NULL
Allowed roles: customer, business.
Table 2: organizations
Column	Type	Constraint
id	BIGINT	Primary key
name	VARCHAR(200)	NOT NULL
created_at	TIMESTAMPTZ	NOT NULL
A business user belongs to an organization through the membership table.
Table 3: organization_memberships
Column	Type	Constraint
id	BIGINT	Primary key
user_id	BIGINT	FK → users
organization_id	BIGINT	FK → organizations
membership_role	VARCHAR(30)	NOT NULL
created_at	TIMESTAMPTZ	NOT NULL
We will use owner and member as membership roles.

Unique constraint: (user_id, organization_id).
Table 4: products
Column	Type	Constraint
id	BIGINT	Primary key
organization_id	BIGINT	FK → organizations
name	VARCHAR(200)	NOT NULL
description	TEXT	NULL
category	VARCHAR(100)	NULL
brand	VARCHAR(100)	NULL
sku	VARCHAR(100)	NULL
image_url	TEXT	NULL
status	VARCHAR(30)	NOT NULL
created_at	TIMESTAMPTZ	NOT NULL
SKU will be unique within an organization when provided.
Table 5: reviews
Column	Type	Constraint
id	BIGINT	Primary key
product_id	BIGINT	FK → products
submitted_by	BIGINT	FK → users, nullable
organization_id	BIGINT	FK → organizations, nullable
source	VARCHAR(30)	NOT NULL
external_review_id	VARCHAR(255)	Nullable
reviewer_identifier	VARCHAR(255)	Nullable
title	VARCHAR(255)	Nullable
content	TEXT	NOT NULL
rating	SMALLINT	1–5
review_date	TIMESTAMPTZ	Nullable
created_at	TIMESTAMPTZ	NOT NULL
Allowed sources:
- sample
- user_submitted
- csv_upload
organization_id identifies the importing organization for business-owned datasets. Customer-submitted reviews need not belong to an importing organization.
Table 6: review_analyses
Column	Type	Constraint
id	BIGINT	Primary key
review_id	BIGINT	FK → reviews
sentiment	VARCHAR(20)	Nullable
confidence	NUMERIC(5,4)	Nullable
risk_score	SMALLINT	Nullable
risk_level	VARCHAR(20)	Nullable
is_suspicious	BOOLEAN	Nullable
detection_reasons	JSONB	Nullable
model_version	VARCHAR(100)	NOT NULL
analysis_status	VARCHAR(30)	NOT NULL
analyzed_at	TIMESTAMPTZ	Nullable
We will use analysis statuses such as pending, completed and failed.

We will preserve historical model versions instead of overwriting previous analysis records.
Table 7: review_aspects
Column	Type	Constraint
id	BIGINT	Primary key
analysis_id	BIGINT	FK → review_analyses
aspect	VARCHAR(150)	NOT NULL
sentiment	VARCHAR(20)	NOT NULL
confidence	NUMERIC(5,4)	Nullable
Example aspects: battery, camera, display, delivery.
Table 8: csv_imports
Column	Type	Constraint
id	BIGINT	Primary key
organization_id	BIGINT	FK → organizations
uploaded_by	BIGINT	FK → users
filename	VARCHAR(255)	NOT NULL
status	VARCHAR(30)	NOT NULL
total_rows	INTEGER	DEFAULT 0
successful_rows	INTEGER	DEFAULT 0
failed_rows	INTEGER	DEFAULT 0
created_at	TIMESTAMPTZ	NOT NULL
4.5 Important database indexes
We will add indexes to support common queries:
CREATE INDEX idx_products_organization
ON products (organization_id);

CREATE INDEX idx_reviews_product
ON reviews (product_id);

CREATE INDEX idx_reviews_source
ON reviews (source);

CREATE INDEX idx_reviews_created_at
ON reviews (created_at);

CREATE INDEX idx_reviews_organization
ON reviews (organization_id);

CREATE INDEX idx_analysis_review
ON review_analyses (review_id);

CREATE INDEX idx_analysis_sentiment
ON review_analyses (sentiment);

CREATE INDEX idx_analysis_risk
ON review_analyses (risk_level);

CREATE INDEX idx_csv_import_organization
ON csv_imports (organization_id);


We will also evaluate full-text and trigram indexes for review searches when implementing the backend.

Database design decision: We will use PostgreSQL JSONB for detection reasons because a review can have multiple different detection signals.