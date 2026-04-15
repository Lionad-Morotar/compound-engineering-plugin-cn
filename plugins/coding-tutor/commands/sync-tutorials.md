# Sync Coding Tutor Tutorials

将你的教程提交并推送到 GitHub 仓库，以便备份和在移动设备上阅读。

## Instructions

1. **进入教程仓库**：`cd ~/coding-tutor-tutorials`

2. **检查变更**：运行 `git status` 查看新增或修改的内容

3. **如果有变更**：
   - 暂存所有变更：`git add -A`
   - 创建提交，消息总结添加/更新的内容（例如 "Add tutorial on React hooks" 或 "Update quiz scores"）
   - 推送到 origin：`git push`

4. **如果没有 GitHub 远程仓库**：
   - 创建仓库：`gh repo create coding-tutor-tutorials --private --source=. --push`

5. **报告结果**：告诉用户已同步的内容，或告知所有内容已是最新

## Notes

- 教程仓库位于：`~/coding-tutor-tutorials/`
- 创建 GitHub 仓库时始终使用 `--private`
- 这是你的个人学习旅程——记得备份！
