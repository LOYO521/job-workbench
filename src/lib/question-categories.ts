export type QuestionCategoryGroupId =
  | "container"
  | "system"
  | "data"
  | "middleware"
  | "language"
  | "architecture"
  | "interview";

export type QuestionCategoryDef = {
  id: string;
  group: QuestionCategoryGroupId;
  zh: string;
  en: string;
  aliases: string[];
  pattern?: RegExp;
};

export type QuestionCategoryGroupDef = {
  id: QuestionCategoryGroupId;
  zh: string;
  en: string;
};

export const QUESTION_CATEGORY_GROUPS: QuestionCategoryGroupDef[] = [
  { id: "container", zh: "容器与云原生", en: "Containers & Cloud Native" },
  { id: "system", zh: "系统与网络", en: "Systems & Network" },
  { id: "data", zh: "数据库与缓存", en: "Databases & Cache" },
  { id: "middleware", zh: "中间件与消息队列", en: "Middleware & Messaging" },
  { id: "language", zh: "编程语言与前端", en: "Languages & Frontend" },
  { id: "architecture", zh: "架构与算法", en: "Architecture & Algorithms" },
  { id: "interview", zh: "面试综合", en: "General Interview" },
];

export const QUESTION_CATEGORIES: QuestionCategoryDef[] = [
  {
    id: "docker",
    group: "container",
    zh: "Docker 容器",
    en: "Docker",
    aliases: ["container", "containers", "容器", "docker容器"],
    pattern: /\bdocker\b|dockerfile|namespace|cgroup|容器镜像|镜像层/i,
  },
  {
    id: "kubernetes",
    group: "container",
    zh: "Kubernetes",
    en: "Kubernetes",
    aliases: ["k8s", "kube", "k8s集群", "kubernetes集群"],
    pattern: /kubernetes|\bk8s\b|kubectl|\bpod\b|kubelet|deployment|statefulset|容器编排/i,
  },
  {
    id: "helm",
    group: "container",
    zh: "Helm 与发布",
    en: "Helm",
    aliases: ["helm chart", "charts"],
    pattern: /\bhelm\b|helm chart|values\.ya?ml/i,
  },
  {
    id: "devops",
    group: "container",
    zh: "CI/CD 与 DevOps",
    en: "CI/CD & DevOps",
    aliases: ["cicd", "ci/cd", "ci-cd", "jenkins", "gitlab-ci", "github-actions", "git", "devops", "流水线"],
    pattern: /ci\/cd|\bcicd\b|jenkins|gitlab-ci|github actions|流水线|灰度发布|滚动发布|蓝绿部署/i,
  },
  {
    id: "cloud",
    group: "container",
    zh: "云原生与公有云",
    en: "Cloud & Cloud Native",
    aliases: ["cloud-native", "云原生", "公有云", "aliyun", "阿里云", "aws", "serverless", "对象存储"],
    pattern: /云原生|公有云|serverless|aliyun|阿里云|\baws\b|\bazure\b|对象存储|\bcdn\b|负载均衡/i,
  },
  {
    id: "linux",
    group: "system",
    zh: "Linux / 操作系统",
    en: "Linux / OS",
    aliases: ["os", "操作系统", "unix", "系统"],
    pattern: /\blinux\b|epoll|\bfork\b|操作系统|虚拟内存|文件系统|进程调度|信号量|i\/o 模型/i,
  },
  {
    id: "shell",
    group: "system",
    zh: "Shell 与命令行",
    en: "Shell & CLI",
    aliases: ["bash", "命令行", "shell脚本"],
    pattern: /\bbash\b|\bawk\b|\bsed\b|shell 脚本|shell脚本|命令行|\bvim\b|grep/i,
  },
  {
    id: "network",
    group: "system",
    zh: "计算机网络",
    en: "Computer Network",
    aliases: ["tcp", "http", "tcp/ip", "网络", "net", "http/https"],
    pattern: /\btcp\b|\budp\b|\bhttp\b|\bdns\b|tls|三次握手|四次挥手|网络/i,
  },
  {
    id: "mysql",
    group: "data",
    zh: "MySQL / 关系型数据库",
    en: "MySQL / RDBMS",
    aliases: ["sql", "postgres", "postgresql", "oracle", "关系型数据库", "数据库"],
    pattern: /\bmysql\b|innodb|索引|事务隔离|explain|慢查询|关系型数据库|分库分表/i,
  },
  {
    id: "redis",
    group: "data",
    zh: "Redis / 缓存",
    en: "Redis / Cache",
    aliases: ["cache", "缓存", "memcached"],
    pattern: /\bredis\b|缓存|zset|跳表|\baof\b|\brdb\b/i,
  },
  {
    id: "mongodb",
    group: "data",
    zh: "MongoDB / NoSQL",
    en: "MongoDB / NoSQL",
    aliases: ["nosql", "mongo", "文档数据库"],
    pattern: /\bmongodb\b|\bmongo\b|nosql/i,
  },
  {
    id: "elasticsearch",
    group: "data",
    zh: "Elasticsearch / 检索",
    en: "Elasticsearch / Search",
    aliases: ["es", "elk", "elastic", "全文检索"],
    pattern: /elasticsearch|\belk\b|倒排索引|全文检索/i,
  },
  {
    id: "kafka",
    group: "middleware",
    zh: "Kafka / 消息队列",
    en: "Kafka / Message Queue",
    aliases: ["消息队列", "mq", "消息中间件"],
    pattern: /\bkafka\b|消息队列|消息中间件|\bmq\b/i,
  },
  {
    id: "rabbitmq",
    group: "middleware",
    zh: "RabbitMQ",
    en: "RabbitMQ",
    aliases: ["amqp"],
    pattern: /rabbitmq|\bamqp\b/i,
  },
  {
    id: "nginx",
    group: "middleware",
    zh: "Nginx / 网关",
    en: "Nginx / Gateway",
    aliases: ["gateway", "网关", "反向代理"],
    pattern: /\bnginx\b|反向代理|\bgateway\b/i,
  },
  {
    id: "java",
    group: "language",
    zh: "Java / JVM",
    en: "Java / JVM",
    aliases: ["jvm", "spring", "springboot"],
    pattern: /\bjava\b|\bjvm\b|\bgc\b|spring|线程池/i,
  },
  {
    id: "go",
    group: "language",
    zh: "Go / Golang",
    en: "Go / Golang",
    aliases: ["golang"],
    pattern: /golang|\bgo\b|goroutine|\bchannel\b|defer/i,
  },
  {
    id: "python",
    group: "language",
    zh: "Python",
    en: "Python",
    aliases: ["py", "py3"],
    pattern: /\bpython\b|\bgil\b|装饰器|pytest/i,
  },
  {
    id: "frontend",
    group: "language",
    zh: "JavaScript / 前端",
    en: "JavaScript / Frontend",
    aliases: ["js", "javascript", "typescript", "ts", "react", "vue", "css", "html", "前端"],
    pattern: /javascript|typescript|\breact\b|\bvue\b|浏览器|\bcss\b|\bhtml\b|前端/i,
  },
  {
    id: "distributed",
    group: "architecture",
    zh: "分布式与微服务",
    en: "Distributed Systems",
    aliases: ["microservice", "microservices", "微服务", "分布式", "高并发"],
    pattern: /微服务|分布式|高并发|一致性|\braft\b|\bpaxos\b|限流|熔断|幂等/i,
  },
  {
    id: "system-design",
    group: "architecture",
    zh: "系统设计与架构",
    en: "System Design",
    aliases: ["architecture", "架构", "高可用", "systemdesign"],
    pattern: /系统设计|架构设计|架构|高可用|\brpc\b|消息驱动/i,
  },
  {
    id: "design-pattern",
    group: "architecture",
    zh: "设计模式",
    en: "Design Patterns",
    aliases: ["oop", "solid", "设计模式"],
    pattern: /设计模式|面向对象|\bsolid\b|\bddd\b/i,
  },
  {
    id: "algorithm",
    group: "architecture",
    zh: "算法与数据结构",
    en: "Algorithms & Data Structures",
    aliases: ["leetcode", "数据结构", "算法"],
    pattern: /算法|排序|动态规划|二叉树|链表|哈希表|时间复杂度/i,
  },
  {
    id: "project",
    group: "interview",
    zh: "项目经验",
    en: "Project Experience",
    aliases: ["projects", "项目", "项目复盘"],
    pattern: /项目经历|项目经验|项目复盘|项目|难点|亮点/i,
  },
  {
    id: "behavior",
    group: "interview",
    zh: "行为面试 / HR 面",
    en: "Behavioral / HR",
    aliases: ["hr", "soft-skill", "softskills", "软技能", "行为面试", "hr面"],
    pattern: /行为面试|\bhr\b|职业规划|离职原因|软技能/i,
  },
  {
    id: "general",
    group: "interview",
    zh: "通用 / 其他",
    en: "General / Other",
    aliases: ["other", "misc", "通用", "其他", "未分类", "综合"],
  },
];

export const PRESET_QUESTION_CATEGORY_IDS = QUESTION_CATEGORIES.map((category) => category.id);

const CATEGORY_BY_ID = new Map(QUESTION_CATEGORIES.map((category) => [category.id, category]));

const CATEGORY_LOOKUP = (() => {
  const lookup = new Map<string, string>();
  for (const category of QUESTION_CATEGORIES) {
    for (const key of [category.id, category.zh, category.en, ...category.aliases]) {
      lookup.set(lookupKey(key), category.id);
    }
  }
  return lookup;
})();

// Specific categories first so "K8s Pod 网络" lands in Kubernetes instead of Network.
const DETECT_PRIORITY = [
  "kubernetes",
  "docker",
  "helm",
  "devops",
  "cloud",
  "redis",
  "mysql",
  "mongodb",
  "elasticsearch",
  "kafka",
  "rabbitmq",
  "nginx",
  "java",
  "go",
  "python",
  "network",
  "frontend",
  "shell",
  "linux",
  "distributed",
  "system-design",
  "design-pattern",
  "algorithm",
  "project",
  "behavior",
];

const MAX_CATEGORY_LENGTH = 40;

function lookupKey(value: string) {
  return value.trim().toLowerCase().replace(/[\s_]+/g, "-");
}

export function isQuestionCategoryGroupId(value: string): value is QuestionCategoryGroupId {
  return QUESTION_CATEGORY_GROUPS.some((group) => group.id === value);
}

export function questionCategoryLabel(category: string, locale = "zh-CN") {
  const canonical = canonicalQuestionCategory(category);
  const def = CATEGORY_BY_ID.get(canonical);
  if (!def) return canonical;
  return locale.toLowerCase().startsWith("zh") ? def.zh : def.en;
}

export function questionCategoryGroupLabel(groupId: QuestionCategoryGroupId, locale = "zh-CN") {
  const group = QUESTION_CATEGORY_GROUPS.find((item) => item.id === groupId);
  if (!group) return groupId;
  return locale.toLowerCase().startsWith("zh") ? group.zh : group.en;
}

/** 只做别名/中英文名映射，未知值按自定义分类原样保留。 */
export function canonicalQuestionCategory(value: string | null | undefined): string {
  const raw = (value ?? "").trim();
  if (!raw) return "general";
  return CATEGORY_LOOKUP.get(lookupKey(raw)) ?? raw;
}

export function isPresetQuestionCategory(category: string | null | undefined): boolean {
  const raw = (category ?? "").trim();
  if (!raw) return false;
  return CATEGORY_LOOKUP.has(lookupKey(raw));
}

export function questionCategoryGroupId(category: string | null | undefined): QuestionCategoryGroupId | "custom" {
  return CATEGORY_BY_ID.get(canonicalQuestionCategory(category))?.group ?? "custom";
}

/** 从题目 / 答案文本推断预置分类，无法判断时返回空字符串。 */
export function detectQuestionCategory(text: string): string {
  const value = (text ?? "").trim();
  if (!value) return "";
  for (const id of DETECT_PRIORITY) {
    const def = CATEGORY_BY_ID.get(id);
    if (def?.pattern?.test(value)) return id;
  }
  return "";
}

/**
 * 写入数据库前的分类归一化：预置 id / 中英文名 / 别名 → 预置 id；
 * 否则按关键词推断；仍无法判断时保留为用户自定义分类（小写短横线形式，最多 40 字符）。
 */
export function normalizeQuestionCategory(value: string | null | undefined, fallback = "general"): string {
  const raw = (value ?? "").trim();
  if (!raw) return fallback;
  const mapped = CATEGORY_LOOKUP.get(lookupKey(raw));
  if (mapped) return mapped;
  const detected = detectQuestionCategory(raw);
  if (detected) return detected;
  const slug = raw.toLowerCase().replace(/\s+/g, "-");
  return (slug || raw).slice(0, MAX_CATEGORY_LENGTH);
}
