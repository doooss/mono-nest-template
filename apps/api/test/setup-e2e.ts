// E2E 테스트를 위한 환경 변수 설정
process.env.NODE_ENV = 'local';
process.env.PORT = '3000';
process.env.DB_DATABASE = `:memory:`; // 메모리 DB 사용 (테스트 격리)
process.env.SWAGGER_USER = 'admin';
process.env.SWAGGER_PASSWORD = 'admin';
process.env.ALLOWED_ORIGINS = '*';
