// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    // 声明用户数据变量（不再直接赋值，改为从服务器获取）
    let userData = null;

    // DOM 元素引用
    const flipContainer = document.getElementById('flipContainer');
    const navDots = document.getElementById('navDots');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');

    // 当前卡片索引
    let currentIndex = 0;
    const totalCards = 7; // 总共有5张卡片（包括结尾卡片）
    const AUTO_FLIP_INTERVAL = 5000; // 5秒翻一页

    // 自动翻页定时器
    let autoFlipTimer;

    // 从服务器获取用户数据的异步函数
    async function fetchUserData() {
        try {
            // 替换为你的实际接口地址
            console.log("==============1==============");
            const urlParams = new URLSearchParams(window.location.search);
            const homeUserName = urlParams.get("home_user_name");
            console.log("获取到的用户名参数:", homeUserName);

            // 构建请求URL
            const apiUrl = `/handler/app/getAnnualKanbanData`;
            console.log("请求URL:", apiUrl);

            // 发送POST请求，参数放在JSON请求体中
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    userName: homeUserName || ''
                })
            });
            // 检查请求是否成功（HTTP状态码200-299）
            if (!response.ok) {
                throw new Error(`请求失败：${response.status} ${response.statusText}`);
            }

            // 解析JSON数据（根据服务器返回格式调整）
            const data = await response.json();

            // console.log('data======',data)
            // // 验证返回数据的完整性（防止服务器返回数据缺失导致页面出错）
            // const requiredFields = [
            //     'firstLoginDate', 'daysSinceFirstLogin'
            //     // 'totalLogins', 'latestLoginDate',
            //     // 'latestLoginTime', 'processedDocuments'
            // ];
            // const missingFields = requiredFields.filter(field => !data.hasOwnProperty(field));
            //
            // if (missingFields.length > 0) {
            //     throw new Error(`服务器返回数据缺失：${missingFields.join(', ')}`);
            // }

            // 赋值给全局的userData变量
            userData = data;
            console.log('数据获取成功:', userData);
            return userData;

        } catch (error) {
            // 异常处理：打印错误日志，并使用备用模拟数据保证页面可用
            console.error('获取用户数据失败:', error);

            // 备用模拟数据（防止接口故障导致页面完全不可用）
            userData = {
                firstLoginDate: '2025年1月15日',
                daysSinceFirstLogin: 320,
                totalLogins: 245,
                loginPercent: 85,
                latestLoginDate: '2025年12月18日',
                latestLoginTime: '23:45',
                processedDocuments: 1842,
                peakMonth: '12月',
                peakCount: 650
            };

            return userData;
        }
    }

    // 初始化导航点
    function initNavDots() {
        navDots.innerHTML = '';
        for (let i = 0; i < totalCards; i++) {
            const dot = document.createElement('div');
            dot.classList.add('dot');
            if (i === 0) dot.classList.add('active');
            dot.dataset.index = i;
            dot.addEventListener('click', () => goToCard(i));
            navDots.appendChild(dot);
        }
    }

    // 更新导航点状态
    function updateNavDots() {
        const dots = navDots.querySelectorAll('.dot');
        dots.forEach((dot, index) => {
            if (index === currentIndex) {
                dot.classList.add('active');
            } else {
                dot.classList.remove('active');
            }
        });
    }

    // 显示指定索引的卡片 - 带淡入淡出动画
    function showCard(index) {
        // 获取当前活动卡片和即将显示的卡片
        const currentCard = document.querySelector(`.flip-card[data-index="${currentIndex}"]`);
        const nextCard = document.querySelector(`.flip-card[data-index="${index}"]`);

        if (currentCard && nextCard && currentIndex !== index) {
            // 首先添加淡出效果到当前卡片
            currentCard.classList.remove('active');

            // 然后添加淡入效果到下一个卡片
            setTimeout(() => {
                // 移除所有卡片的活动类
                document.querySelectorAll('.flip-card').forEach(card => {
                    card.classList.remove('active', 'next', 'prev');
                });

                // 设置新卡片为活动状态
                nextCard.classList.add('active');

                // 设置相邻卡片的状态
                if (index > 0) {
                    const prevCard = document.querySelector(`.flip-card[data-index="${index - 1}"]`);
                    if (prevCard) prevCard.classList.add('prev');
                }

                if (index < totalCards - 1) {
                    const nextCardTemp = document.querySelector(`.flip-card[data-index="${index + 1}"]`);
                    if (nextCardTemp) nextCardTemp.classList.add('next');
                }

                currentIndex = index;
                updateNavDots();

                // 在卡片完全显示后启动数字动画
                setTimeout(() => {
                    if (index !== 4) { // 最后一个卡片不需要数字动画
                        animateNumber(`.flip-card[data-index="${index}"] .number`);
                    }
                }, 400);
            }, 20); // 短暂延迟以确保动画效果
        } else if (currentCard && nextCard) {
            // 如果是同一张卡片，也需要更新状态但不执行切换动画
            document.querySelectorAll('.flip-card').forEach(card => {
                card.classList.remove('active', 'next', 'prev');
            });

            nextCard.classList.add('active');

            if (index > 0) {
                const prevCard = document.querySelector(`.flip-card[data-index="${index - 1}"]`);
                if (prevCard) prevCard.classList.add('prev');
            }

            if (index < totalCards - 1) {
                const nextCardTemp = document.querySelector(`.flip-card[data-index="${index + 1}"]`);
                if (nextCardTemp) nextCardTemp.classList.add('next');
            }

            currentIndex = index;
            updateNavDots();

            // 在卡片完全显示后启动数字动画
            setTimeout(() => {
                if (index !== 4) { // 最后一个卡片不需要数字动画
                    animateNumber(`.flip-card[data-index="${index}"] .number`);
                }
            }, 400);
        }
    }

    // 数字动画函数
    function animateNumber(selector) {
        const numberElement = document.querySelector(selector);
        if (!numberElement || isNaN(parseInt(numberElement.textContent))) {
            return; // 如果元素不存在或内容不是数字则返回
        }

        const targetNumber = parseInt(numberElement.getAttribute('data-target') || numberElement.textContent);
        // 如果是第一次设置，存储目标值并直接显示
        if (!numberElement.hasAttribute('data-target')) {
            numberElement.setAttribute('data-target', targetNumber);
        }

        const duration = 2000; // 动画持续时间2秒
        const startTime = performance.now();

        // 重置为0
        numberElement.textContent = '0';

        function updateCounter(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // 使用缓动函数
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            const currentNumber = Math.floor(easeProgress * targetNumber);

            numberElement.textContent = currentNumber;

            if (progress < 1) {
                requestAnimationFrame(updateCounter);
            } else {
                numberElement.textContent = targetNumber; // 确保最终值正确
            }
        }

        requestAnimationFrame(updateCounter);
    }

    // 切换到指定卡片
    function goToCard(index) {
        if (index >= 0 && index < totalCards && index !== currentIndex) {
            showCard(index);
            resetAutoFlip(); // 重置自动翻页计时器
        }
    }

    // 下一张卡片
    function nextCard() {
        if (currentIndex < totalCards - 1) {
            goToCard(currentIndex + 1);
        } else {
            // 如果已经是最后一张，则循环回到第一张
            goToCard(0);
        }
    }

    // 上一张卡片
    function prevCard() {
        if (currentIndex > 0) {
            goToCard(currentIndex - 1);
        } else {
            // 如果是第一张，则跳转到最后一张
            goToCard(totalCards - 1);
        }
    }

    // 开始自动翻页
    function startAutoFlip() {
        autoFlipTimer = setTimeout(() => {
            nextCard();
        }, AUTO_FLIP_INTERVAL);
    }

    // 重置自动翻页计时器
    function resetAutoFlip() {
        clearTimeout(autoFlipTimer);
        startAutoFlip();
    }

    // 绑定按钮事件
    prevBtn.addEventListener('click', () => {
        prevCard();
        resetAutoFlip(); // 重新开始自动翻页
    });

    nextBtn.addEventListener('click', () => {
        nextCard();
        resetAutoFlip(); // 重新开始自动翻页
    });

    // 键盘事件支持
    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            prevCard();
            resetAutoFlip(); // 重新开始自动翻页
        } else if (e.key === 'ArrowRight') {
            nextCard();
            resetAutoFlip(); // 重新开始自动翻页
        }
    });

    // 鼠标悬停暂停自动翻页
    flipContainer.addEventListener('mouseenter', () => {
        clearTimeout(autoFlipTimer);
    });

    flipContainer.addEventListener('mouseleave', () => {
        startAutoFlip();
    });

    // 填充数据到页面
    function populateData() {
        if (!userData) return; // 数据未加载时不执行

        document.getElementById('daysSinceFirstLogin').textContent = userData.data4[0].daysSinceFirstLogin;
        document.getElementById('firstLoginDate').textContent = userData.data2[0].firstLoginDate;
        document.getElementById('totalLogins').textContent = userData.data1[0].totalLogins;
        document.getElementById('latestLoginDate').textContent = userData.data3[0].latestLoginDate;
        document.getElementById('latestLoginTime').textContent = userData.data3[0].latestLoginTime;
        document.getElementById('processedDocuments').textContent = userData.data5[0].processedDocuments;
        document.getElementById('loginPercent').textContent = userData.data6[0].loginPercent;
        document.getElementById('peakMonth').textContent = userData.data7[0].peakMonth;
        document.getElementById('peakCount').textContent = userData.data7[0].peakCount;
    }

    // 初始化页面（改为异步函数）
    async function init() {
        // 1. 先从服务器获取数据
        await fetchUserData();

        // 2. 数据获取完成后再填充和初始化
        populateData();
        initNavDots();
        showCard(0);

        // 3. 为初始卡片启动数字动画，稍作延迟确保DOM已渲染
        setTimeout(() => {
            animateNumber(`.flip-card[data-index="0"] .number`);
        }, 600);

        // 4. 启动自动翻页
        startAutoFlip();
    }

    // 启动应用
    init();
});

// 页面加载完成后的简单初始化
window.addEventListener('load', function() {
    // 不再添加复杂动画效果，只保持基本初始化
});
