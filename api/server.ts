// 生产/开发环境的启动入口：仅负责监听端口，业务逻辑全部在 index.ts 中定义。
import { app, PORT } from './index.js';

app.listen(PORT, () => {
  console.log(`GenomeLab API server running on http://localhost:${PORT}`);
});
