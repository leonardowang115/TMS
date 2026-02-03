# 2025年度物流系统使用总结

这是一个企业物流系统的年度总结页面，采用卡片翻页效果展示用户的年度使用数据，类似于支付宝个人年度账单的设计。

## 功能特点

- 卡片翻页效果，展示用户年度使用数据
- 自动翻页功能（每5秒自动切换）
- 支持手动翻页（点击导航点、箭头按钮或键盘方向键）
- 响应式设计，适配不同屏幕尺寸
- 鼠标悬停暂停自动播放

## 展示内容

1. **时光印记** - 距离首次登录的天数
2. **登录足迹** - 年度登录总次数
3. **深夜守护** - 最晚登录的时间记录
4. **成就回顾** - 处理的单据总数
5. **感谢页面** - 感谢用户的贡献

## 文件结构

```
logistics-summary/
├── index.html     # 主页面
├── style.css      # 样式文件
├── script.js      # JavaScript逻辑
└── README.md      # 说明文档
```

## 使用方法

1. 直接在浏览器中打开 [index.html](file:///C:/workspace/logistics-summary/index.html) 文件即可查看效果
2. 如需自定义数据，请修改 [script.js](file:///C:/workspace/logistics-summary/script.js) 文件中的 `userData` 对象

## 自定义数据

编辑 [script.js](file:///C:/workspace/logistics-summary/script.js) 文件中的以下部分来自定义用户数据：

```javascript
const userData = {
    firstLoginDate: '2025年1月15日',  // 用户首次登录日期
    daysSinceFirstLogin: 320,       // 自首次登录以来的天数
    totalLogins: 245,               // 年度登录总次数
    latestLoginDate: '2025年12月18日', // 最晚登录日期
    latestLoginTime: '23:45',       // 最晚登录时间
    processedDocuments: 1842        // 处理的单据总数
};
```

## 设计特色

- 采用现代化渐变背景
- 卡片式设计，清晰展示各项数据
- 平滑的翻页动画效果
- 适配不同屏幕尺寸的响应式布局
- 清晰的数据可视化展示

## 技术栈

- HTML5
- CSS3 (包含动画和响应式设计)
- JavaScript (ES6+)