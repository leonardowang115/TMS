function logmsg(msg) {
    common.getLogger("**********order_pod_task.js**********").info(msg);
}

/*组件国内未上传回单提醒邮件推送*/
tasks.cmbu_inalnd_pod_not_upload_task= function ($, taskContext, args) {
    common.pod_not_upload_email_to_carrier($,'CMBU','国内')
}
/*组件国际未上传回单提醒邮件推送*/
tasks.cmbu_oversea_pod_not_upload_task= function ($, taskContext, args) {
    common.pod_not_upload_email_to_carrier($,'CMBU','国际')
}

/*支架国际未上传回单提醒邮件推送*/
tasks.tbu_oversea_pod_not_upload_task= function ($, taskContext, args) {
    common.pod_not_upload_email_to_carrier($,'TBU','国际')
}
/*支架国内未上传回单提醒邮件推送*/
tasks.tbu_inalnd_pod_not_upload_task= function ($, taskContext, args) {
    common.pod_not_upload_email_to_carrier($,'TBU','国内')
}

/*储能国际未上传回单提醒邮件推送*/
tasks.esbu_oversea_pod_not_upload_task= function ($, taskContext, args) {
    common.pod_not_upload_email_to_carrier($,'ESBU','国际')
}
/*储能国内未上传回单提醒邮件推送*/
tasks.esbu_inalnd_pod_not_upload_task= function ($, taskContext, args) {
    common.pod_not_upload_email_to_carrier($,'ESBU','国内')
}

/*主材国际未上传回单提醒邮件推送*/
tasks.mmbu_oversea_pod_not_upload_task= function ($, taskContext, args) {
    common.pod_not_upload_email_to_carrier($,'MMBU','国际')
}
/*主材国内未上传回单提醒邮件推送*/
tasks.mmbu_inalnd_pod_not_upload_task= function ($, taskContext, args) {
    common.pod_not_upload_email_to_carrier($,'MMBU','国内')
}