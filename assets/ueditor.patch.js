/**
* UEditor 补丁工作
* 0. 增加配置
* 1. 禁用初始化时向后端访问 config.json 的操作，所以配置使用前端配置即可
* 2. 改变 getActionUrl 请求的地址，所有的地址不再是 controller.php 形式，而应该采用 Logwire 后端自己的接口形式
*/
(function () {
    var UE = window.UE
    var domUtils = UE.dom.domUtils
    var utils = UE.utils

    // 0. 增加配置
    window.UEDITOR_CONFIG.imageActionName = 'upload'
    window.UEDITOR_CONFIG.imageFieldName = 'file'
    window.UEDITOR_CONFIG.imageAllowFiles = [".png", ".jpg", ".jpeg", ".gif", ".bmp"]
    window.UEDITOR_CONFIG.imageUrlPrefix = '/api/doc/get/'

    // 1. 禁用初始化时向后端访问 config.json 的操作，所以配置使用前端配置即可
    UE.Editor.prototype.loadServerConfig = function () {
        var me = this;
        me.fireEvent("serverConfigLoaded");
        me._serverConfigLoaded = true;
    }

    // 2. 改变 getActionUrl 请求的地址，所有的地址不再是 controller.php 形式，而应该采用 Logwire 后端自己的接口形式
    UE.Editor.prototype.getActionUrl = function (action) {
        return '/api/doc/' + action
    }
    function readCookie(name) {
        const match = document.cookie.match(new RegExp('(^|;\\s*)(' + name + ')=([^;]*)'))
        return (match ? decodeURIComponent(match[3]) : null)
    }

    // 请求可以在 URL query 中加入  _csrf=xxxxx 的方式，通过CSRF的校验
    var ue = UE.getEditor('container')
    ue.ready(function () {
        ue.execCommand('serverparam', {
            _csrf: readCookie('XSRF-TOKEN')
        })
    })
})();