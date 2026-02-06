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
    var user_num="select u.EMAIL  from tri_user u JOIN ( SELECT USER_gID  FROM TRI_USER_LOGIN_HISTORY  GROUP BY USER_gID HAVING COUNT(*) > 7) log ON u.USER_GID = log.USER_gID where DEFAULT_ROLE_GID in ('DEFAULT.CMBU_AR_FINANCE','DEFAULT.TBU_WAREHOUSE','DEFAULT.CMBU_ADMIN','DEFAULT.TBU_ADMIN','DEFAULT.EU_ADMIN','DEFAULT.PROJECT','DEFAULT.DOCUMENTS_CUSTOMS_AFFAIRS','DEFAULT.LOGISTICS','DEFAULT.MMBU_INLAND_LOGISTICS','DEFAULT.ESBU_INLAND_LOGISTICS','DEFAULT.CMBU_OVERSEA_SERVPROV','DEFAULT.TBU_OVERSEA_SERVPROV','DEFAULT.MMBU_OVERSEA_SERVPROV','DEFAULT.ESBU_OVERSEA_SERVPROV','DEFAULT.CMBU_INLAND_SERVPROV','DEFAULT.TBU_INLAND_SERVPROV','DEFAULT.ESBU_INLAND_SERVPROV','DEFAULT.MMBU_INLAND_SERVPROV','DEFAULT.CMBU_OVERSEA_SOURCING','DEFAULT.CMBU_INLAND_SOURCING','DEFAULT.TBU_OVERSEA_SOURCING','DEFAULT.TBU_INLAND_SOURCING','DEFAULT.CMBU_OVERSEA_FINANCE','DEFAULT.CMBU_INLAND_FINANCE','DEFAULT.TBU_INLAND_FINANCE','DEFAULT.TBU_OVERSEA_FINANCE','DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS','DEFAULT.TBU_DOCUMENTS_CUSTOMS_AFFAIRS','DEFAULT.支架物流','DEFAULT.SOURCING','DEFAULT.FINANCE','DEFAULT.OPERATION','DEFAULT.CMBU_OVERSEA_LOGISTICS','DEFAULT.TBU_OVERSEA_LOGISTICS','DEFAULT.MMBU_OVERSEA_LOGISTICS','DEFAULT.ESBU_OVERSEA_LOGISTICS','DEFAULT.CMBU_INLAND_LOGISTICS','DEFAULT.TBU_INLAND_LOGISTICS','DEFAULT.CMBU_WAREHOUSE','DEFAULT.CMBU_INLAND_LOGISTICS_MANAGE','DEFAULT.CMBU_OVERSEA_LOGISTICS_MANAGE','DEFAULT.CMBU_OVERSEA_LOGISTICS_HAIR_BODY','DEFAULT.MMBU_INLAND_KANBAN','DEFAULT.TBU_OVERSEA_KANBAN','DEFAULT.TBU_PROJECT','DEFAULT.CMBU_SEE','DEFAULT.CMBU_TAX_MANAGEMENT','DEFAULT.ESBU_INLAND_SOURCING','DEFAULT.ESBU_INLAND_FINANCE','DEFAULT.CMBU_INLAND_KANBAN','DEFAULT.ADMIN_ROLE','DEFAULT.CMBU_LOGISTICS_PIAN','DEFAULT.TBU_OPERATION','DEFAULT.CN_AFTERSALE','DEFAULT.MMBU_INLAND_SOURCING','DEFAULT.ESBU_DOCUMENTS_CUSTOMS_AFFAIRS','DEFAULT.TBU_TAX_MANAGEMENT','DEFAULT.CMBU_INLAND_LOGISTICS_TAX','DEFAULT.TS_OPS','DEFAULT.ADMIN_ROLE') and email is not null  and (EXPIRATION_TIME >= sysdate or EXPIRATION_TIME is null) and COMMON_NAME not in ('ALICAN SEPET','Michele Alberighi','JOSE TARGHETTA VIGIL-ESCALERA','RAJAT SHARMA','RPA','pauls sona')"
   // var user_num="select u.EMAIL  from tri_user u where DEFAULT_ROLE_GID in ('DEFAULT.ADMIN_ROLE') and email is not null"

    var userNumList = $.queryService.jdbcTemplate.queryForList(user_num);
    logmsg("=========userNumList=====2=====" + userNumList);
    for (var i = 0; i < userNumList.length; i++) {
        if (!common.isNullOrEmpty(userNumList[i].email)) {
            var split_list = userNumList[i].email.toString().split(';')
            for (var j = 0; j < split_list.length; j++) {
                emailList.add(split_list[j]);
            }
        }
    }
    logmsg("=========emailList=====1=====" + emailList);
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
            logmsg("=========emailList=====3=====" + emailList);
            emailList.clear();
            emailList.add("zhaoxin.bian@trinasolar.com");
            messageEmailService.send(title, content, emailList, ccList, "trina_solar_account");
        } else {
            // var email_list = common.arrayList();
            // email_list.add('zhaoxin.bian@trinasolar.com');
            // email_list.add('ling.huang@trinasolar.com');
            // email_list.add('liangliang.wang02@trinasolar.com');
            // email_list.add('hua.yao@trinasolar.com');
            // email_list.add('zhijian.wang@trinasolar.com');
            logmsg("=========emailList=====3=====" + emailList);
            var send_list = common.arrayList();
            for (var i = 0; i < emailList.length; i++) {
                send_list.clear();
                send_list.add(emailList[i])
                messageEmailService.send(title, content, send_list, ccList, "trina_solar_account");
            }
        }

    } catch (error) {
        logmsg("邮件发送失败: " + error.message);
        throw error;
    }

    logmsg("==================annualSendLogMail结束================");
}


