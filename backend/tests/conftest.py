import os
os.environ.setdefault("DATABASE_URL", "mysql+pymysql://root:root@127.0.0.1:3306/test_db")
os.environ.setdefault("SECRET_KEY", "ci-only-secret-key-ci-only-secret-key")
os.environ.setdefault("ALGORITHM", "HS256")
os.environ.setdefault("INTERNAL_SERVICE_TOKEN", "ci-only-service-token")