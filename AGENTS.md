# AI 项目维护约定

开始工作前阅读 [项目协作说明](agent.md) 和 [分支与发布](README.md#分支与发布)。初始化或更新已有部署时，参考 [AI 初始化说明](doc/AI_INIT.md#分支选择与更新)。

- 先用 `git status -sb` 和 `git branch -vv` 确认当前分支、上游和未提交改动。保留与任务无关的本地工作。
- 日常开发、修复和维护默认基于 `develop`。如需独立任务分支，从最新的 `develop` 创建，完成后以 `develop` 为合并目标。提交信息使用中文 Conventional Commits。
- 维护者的 OpenClaw 服务器跟踪 `origin/develop`。更新时核对实际执行路径，保留配置、专辑映射和暂存笔记。报告测试过的提交、测试结果和未验证项。
- `main` 用于公开稳定版。自动化测试和服务器验证通过后，按维护者的发布指示将 `develop` 合入 `main`。日常维护不自动发布。
