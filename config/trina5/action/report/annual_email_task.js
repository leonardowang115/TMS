function logmsg(msg){
    common.getLogger("********annual_email_task.js********").info(msg)
}
tasks.annualSendMail = function ($, taskContext, args) {
    logmsg("==================annualSendMail开始================")

    annualSendLogMail($);
    logmsg("==================annualSendMail结束================")
}

function annualSendLogMail($) {
    logmsg("==================annualSendLogMail开始================");
    var otmHost = common.get_preference($, "Phase5Host", "http://localhost:8080");
    logmsg("======otmHost=====" + otmHost);

    var emailList = common.arrayList();

    var logwireHost = otmHost;

    if (otmHost.indexOf('otms.trinasolar') < 0) {
        emailList.clear();
        emailList.add("zhaoxin.bian@trinasolar.com");
    }
    logmsg("=========emailList=====2=====" + emailList);

    var handUrl = otmHost + "/#/l/annualReport";
    logmsg("======handUrl=====" + handUrl); // 可选：记录 URL 便于调试

    var title = "TMS系统年度报告";
    if (otmHost.indexOf('otms.trinasolar') < 0) {
        title = '【测试】' + title;
    }

    var content =
        "<html>" +
        "<head>" +
        "  <meta charset=\"UTF-8\">" +
        "</head>" +
        "<body>" +

        "<a href=\"" + handUrl + "\" target=\"_blank\">" +
        "<img src=\"https://tos.trinasolar.com/5e9e951d51bf69000adfc4c0/data/f5094366-9b5b-40e6-9ea6-51be2c239862?response-content-disposition=inline%3Bfilename%3DemailBg.png&response-content-encoding=UTF-8&response-content-type=image%2Fpng&AWSAccessKeyId=pms-gpms-api&Expires=2085452565&Signature=aQldbjBAHWCHUYl3V0dwW9tpeVg%3D\"  />" +
        "</a>" +
        "</body>" +
        "</html>";

    var ccList = common.arrayList();

    try {
        var email_log_map = {};
        $.queryService.insert("tm_email_log", email_log_map);

        if (logwireHost.indexOf('172') >= 0 || logwireHost.indexOf('uat') >= 0 || common.isNullOrEmpty(logwireHost)) {
            var email_list = common.arrayList();
            email_list.add('zhaoxin.bian@trinasolar.com');
            messageEmailService.send(title, content, email_list, ccList, "trina_solar_account");
        } else {
            var email_list = common.arrayList();
            email_list.add('zhaoxin.bian@trinasolar.com');
            email_list.add('ling.huang@trinasolar.com');
            email_list.add('liangliang.wang02@trinasolar.com');
            email_list.add('hua.yao@trinasolar.com');
            email_list.add('zhijian.wang@trinasolar.com');
            messageEmailService.send(title, content, email_list, ccList, "trina_solar_account");
        }

    } catch (error) {
        logmsg("邮件发送失败: " + error.message);
        throw error;
    }

    logmsg("==================annualSendLogMail结束================");
}


