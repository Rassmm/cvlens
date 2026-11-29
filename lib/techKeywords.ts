/** Sözlükteki tek bir teknik terim ve eşleşme varyantları */
export interface TechKeyword {
  /** Sonuçlarda gösterilecek standart terim adı */
  canonical: string;
  /** Küçük harfli ve normalize edilmiş metinde aranacak takma adlar */
  aliases: string[];
  /** Büyük/küçük harf duyarlı olarak ham metinde aranacak takma adlar (ör. Go) */
  caseSensitiveAliases?: string[];
  /** Özel derlenmiş regex kalıpları (normalize edilmiş metinde çalışır) */
  customNormalizedPatterns?: RegExp[];
}

/**
 * Deterministik anahtar kelime çıkarımı için teknik terim sözlüğü (~120 terim).
 * Tüm `aliases` girdileri küçük harf ve Türkçe aksansız (normalize edilmiş) yazılır.
 */
export const TECH_KEYWORDS: TechKeyword[] = [
  // ---- Programlama Dilleri ----
  { canonical: 'JavaScript', aliases: ['javascript', 'js', 'ecmascript'] },
  { canonical: 'TypeScript', aliases: ['typescript', 'ts'] },
  { canonical: 'Python', aliases: ['python'] },
  { canonical: 'Java', aliases: ['java'] },
  { canonical: 'C#', aliases: ['c#', 'csharp'] },
  { canonical: 'C++', aliases: ['c++', 'cpp'] },
  { canonical: 'Go', aliases: ['golang'], caseSensitiveAliases: ['Go'] },
  { canonical: 'Rust', aliases: ['rust'] },
  { canonical: 'Kotlin', aliases: ['kotlin'] },
  { canonical: 'Swift', aliases: ['swift'] },
  { canonical: 'PHP', aliases: ['php'] },
  { canonical: 'Ruby', aliases: ['ruby'] },
  { canonical: 'Dart', aliases: ['dart'] },
  { canonical: 'Scala', aliases: ['scala'] },
  { canonical: 'SQL', aliases: ['sql'] },
  { canonical: 'Bash', aliases: ['bash', 'shell scripting'] },

  // ---- Frontend Ekosistemi ----
  { canonical: 'React', aliases: ['react', 'react.js', 'reactjs'] },
  { canonical: 'Next.js', aliases: ['next.js', 'nextjs'] },
  { canonical: 'Vue', aliases: ['vue', 'vue.js', 'vuejs'] },
  { canonical: 'Angular', aliases: ['angular'] },
  { canonical: 'Svelte', aliases: ['svelte', 'sveltekit'] },
  { canonical: 'Redux', aliases: ['redux', 'redux toolkit'] },
  { canonical: 'Zustand', aliases: ['zustand'] },
  { canonical: 'React Query', aliases: ['react query', 'tanstack query'] },
  { canonical: 'Tailwind CSS', aliases: ['tailwind', 'tailwindcss', 'tailwind css'] },
  { canonical: 'HTML', aliases: ['html', 'html5'] },
  {
    canonical: 'CSS',
    aliases: [],
    customNormalizedPatterns: [/(?<![a-z0-9])(?<!tailwind\s)css3?(?![a-z0-9+#])/],
  },
  { canonical: 'Sass', aliases: ['sass', 'scss'] },
  { canonical: 'Webpack', aliases: ['webpack'] },
  { canonical: 'Vite', aliases: ['vite'] },
  { canonical: 'Storybook', aliases: ['storybook'] },

  // ---- Backend ve API ----
  { canonical: 'Node.js', aliases: ['node.js', 'nodejs', 'node'] },
  { canonical: 'Express', aliases: ['express', 'express.js', 'expressjs'] },
  { canonical: 'NestJS', aliases: ['nestjs', 'nest.js'] },
  { canonical: 'Django', aliases: ['django'] },
  { canonical: 'Flask', aliases: ['flask'] },
  { canonical: 'FastAPI', aliases: ['fastapi'] },
  { canonical: 'Spring Boot', aliases: ['spring boot', 'spring'] },
  { canonical: '.NET', aliases: ['.net', 'dotnet', 'asp.net', '.net core'] },
  { canonical: 'GraphQL', aliases: ['graphql'] },
  { canonical: 'REST', aliases: ['rest', 'rest api', 'restful'] },
  { canonical: 'gRPC', aliases: ['grpc'] },
  { canonical: 'WebSocket', aliases: ['websocket', 'websockets'] },
  { canonical: 'tRPC', aliases: ['trpc'] },
  { canonical: 'Microservices', aliases: ['microservices', 'microservice', 'mikroservis', 'mikroservisler'] },
  { canonical: 'OAuth', aliases: ['oauth', 'oauth2'] },
  { canonical: 'JWT', aliases: ['jwt', 'json web token'] },

  // ---- Veri Tabanı ve Mesaj Kuyrukları ----
  { canonical: 'PostgreSQL', aliases: ['postgresql', 'postgres'] },
  { canonical: 'MySQL', aliases: ['mysql'] },
  { canonical: 'MongoDB', aliases: ['mongodb', 'mongo'] },
  { canonical: 'Redis', aliases: ['redis'] },
  { canonical: 'Elasticsearch', aliases: ['elasticsearch', 'elastic search'] },
  { canonical: 'SQLite', aliases: ['sqlite'] },
  { canonical: 'Supabase', aliases: ['supabase'] },
  { canonical: 'Firebase', aliases: ['firebase'] },
  { canonical: 'Prisma', aliases: ['prisma'] },
  { canonical: 'Drizzle', aliases: ['drizzle', 'drizzle orm'] },
  { canonical: 'TypeORM', aliases: ['typeorm'] },
  { canonical: 'Kafka', aliases: ['kafka', 'apache kafka'] },
  { canonical: 'RabbitMQ', aliases: ['rabbitmq'] },

  // ---- Cloud, DevOps ve Altyapı ----
  { canonical: 'AWS', aliases: ['aws', 'amazon web services'] },
  { canonical: 'GCP', aliases: ['gcp', 'google cloud', 'google cloud platform'] },
  { canonical: 'Azure', aliases: ['azure', 'microsoft azure'] },
  { canonical: 'Docker', aliases: ['docker'] },
  { canonical: 'Kubernetes', aliases: ['kubernetes', 'k8s'] },
  { canonical: 'Terraform', aliases: ['terraform'] },
  { canonical: 'Helm', aliases: ['helm'] },
  { canonical: 'Ansible', aliases: ['ansible'] },
  { canonical: 'CI/CD', aliases: ['ci/cd', 'cicd', 'ci-cd'] },
  { canonical: 'GitHub Actions', aliases: ['github actions'] },
  { canonical: 'GitLab CI', aliases: ['gitlab ci'] },
  { canonical: 'Jenkins', aliases: ['jenkins'] },
  { canonical: 'Linux', aliases: ['linux'] },
  { canonical: 'Nginx', aliases: ['nginx'] },
  { canonical: 'Vercel', aliases: ['vercel'] },
  { canonical: 'Git', aliases: ['git'] },
  { canonical: 'Serverless', aliases: ['serverless'] },
  { canonical: 'Prometheus', aliases: ['prometheus'] },
  { canonical: 'Grafana', aliases: ['grafana'] },
  { canonical: 'OpenTelemetry', aliases: ['opentelemetry'] },

  // ---- Yapay Zeka / Makine Öğrenmesi ----
  { canonical: 'Machine Learning', aliases: ['machine learning', 'makine ogrenmesi'] },
  { canonical: 'Deep Learning', aliases: ['deep learning', 'derin ogrenme'] },
  { canonical: 'LLM', aliases: ['llm', 'llms', 'large language model', 'large language models'] },
  { canonical: 'RAG', aliases: ['rag', 'retrieval augmented generation', 'retrieval-augmented generation'] },
  { canonical: 'NLP', aliases: ['nlp', 'natural language processing', 'dogal dil isleme'] },
  { canonical: 'PyTorch', aliases: ['pytorch'] },
  { canonical: 'TensorFlow', aliases: ['tensorflow'] },
  { canonical: 'CUDA', aliases: ['cuda'] },
  { canonical: 'ONNX', aliases: ['onnx'] },
  { canonical: 'TensorRT', aliases: ['tensorrt'] },
  { canonical: 'scikit-learn', aliases: ['scikit-learn', 'sklearn'] },
  { canonical: 'Pandas', aliases: ['pandas'] },
  { canonical: 'NumPy', aliases: ['numpy'] },
  { canonical: 'LangChain', aliases: ['langchain'] },
  { canonical: 'OpenAI', aliases: ['openai'] },
  { canonical: 'Gemini', aliases: ['gemini'] },
  { canonical: 'Hugging Face', aliases: ['hugging face', 'huggingface'] },
  { canonical: 'Computer Vision', aliases: ['computer vision', 'opencv'] },
  { canonical: 'Prompt Engineering', aliases: ['prompt engineering'] },
  { canonical: 'Fine-tuning', aliases: ['fine-tuning', 'fine tuning'] },

  // ---- Test ve Kalite ----
  { canonical: 'Jest', aliases: ['jest'] },
  { canonical: 'Vitest', aliases: ['vitest'] },
  { canonical: 'Cypress', aliases: ['cypress'] },
  { canonical: 'Playwright', aliases: ['playwright'] },
  { canonical: 'Pytest', aliases: ['pytest'] },
  { canonical: 'Selenium', aliases: ['selenium'] },
  { canonical: 'Unit Testing', aliases: ['unit test', 'unit testing', 'birim test'] },
  { canonical: 'TDD', aliases: ['tdd', 'test-driven development', 'test driven development'] },

  // ---- Mobil Geliştirme ----
  { canonical: 'React Native', aliases: ['react native'] },
  { canonical: 'Flutter', aliases: ['flutter'] },
  { canonical: 'Android', aliases: ['android'] },
  { canonical: 'iOS', aliases: ['ios'] },

  // ---- Oyun ve Grafik Programlama ----
  { canonical: 'Unity', aliases: ['unity', 'unity3d'] },
  { canonical: 'Unreal Engine', aliases: ['unreal', 'unreal engine'] },
  { canonical: 'OpenGL', aliases: ['opengl'] },
  { canonical: 'Vulkan', aliases: ['vulkan'] },
  { canonical: 'DirectX', aliases: ['directx'] },
  { canonical: 'Shader', aliases: ['shader', 'shaders', 'hlsl', 'glsl'] },
  { canonical: 'WebGL', aliases: ['webgl'] },
  { canonical: 'Three.js', aliases: ['three.js', 'threejs'] },

  // ---- Genel Mühendislik ve Süreçler ----
  { canonical: 'Agile', aliases: ['agile', 'scrum'] },
  { canonical: 'System Design', aliases: ['system design', 'sistem tasarimi'] },
  { canonical: 'Performance Optimization', aliases: ['performance optimization', 'performans optimizasyonu'] },
  { canonical: 'Zod', aliases: ['zod'] },
  { canonical: 'WebRTC', aliases: ['webrtc'] },
  { canonical: 'Figma', aliases: ['figma'] },
];
