# 代码圣诞树

桌面端全屏 Three.js 动画，包含极光夜空、湖面倒影、粒子圣诞树、螺旋灯带、金色铃铛、雪景和顶部星芒。

直接打开 `index.html` 即可运行，也可以在当前目录启动本地静态服务器。

## 文件

- `index.html`：页面、排版和左侧淡代码纹理
- `app.js`：可直接运行的打包版本
- `christmas-tree.source.js`：可编辑的场景源码
- `assets/great-vibes.ttf`：标题字体
- `preview.png`：桌面端效果截图

## 操作

- 移动鼠标：视角轻微视差
- 双击画面或按 `R`：重新播放生长动画

修改 `christmas-tree.source.js` 后，用 esbuild 重新打包为 `app.js`。
