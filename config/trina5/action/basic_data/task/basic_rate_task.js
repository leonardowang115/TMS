function logmsg(msg) {
    common.getLogger("**********basic_rate_task.js**********").info(msg);
}

/*组件国内费率提醒邮件推送*/
tasks.cmbu_inalnd_rate_email_task= function ($, taskContext, args) {
   common.push_email_to_log($,'CMBU','国内')
}
/*组件国际费率提醒邮件推送*/
tasks.cmbu_oversea_rate_email_task= function ($, taskContext, args) {
    common.push_email_to_log($,'CMBU','国际')
}

/*支架国际费率提醒邮件推送*/
tasks.tbu_oversea_rate_email_task= function ($, taskContext, args) {
    common.push_email_to_log($,'TBU','国际')
}
/*支架国内费率提醒邮件推送*/
tasks.tbu_inalnd_rate_email_task= function ($, taskContext, args) {
    common.push_email_to_log($,'TBU','国内')
}

/*储能国际费率提醒邮件推送*/
tasks.esbu_oversea_rate_email_task= function ($, taskContext, args) {
    common.push_email_to_log($,'ESBU','国际')
}
/*储能国内费率提醒邮件推送*/
tasks.esbu_inalnd_rate_email_task= function ($, taskContext, args) {
    common.push_email_to_log($,'ESBU','国内')
}

/*主材国际费率提醒邮件推送*/
tasks.mmbu_oversea_rate_email_task= function ($, taskContext, args) {
    common.push_email_to_log($,'MMBU','国际')
}
/*主材国内费率提醒邮件推送*/
tasks.mmbu_inalnd_rate_email_task= function ($, taskContext, args) {
    common.push_email_to_log($,'MMBU','国内')
}