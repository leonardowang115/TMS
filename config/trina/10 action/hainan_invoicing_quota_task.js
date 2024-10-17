function logmsg(msg) {
  common.getLogger("hainan_invoicing_quota_task.js").info(msg);
}

//预生成海南月度额度记录
tasks.hainan_invoicing_quota_task = function ($, taskContext, args) {
  logmsg("==================hainan_invoicing_quota_task==========开始======")
  var now_date = new Date();  //日期
  var next_year_month = (parseInt(now_date.getFullYear()) + 1) + '-' + common.getMonthToMon(now_date.getMonth());
  var last_year_month = (parseInt(now_date.getFullYear()) - 1) + '-' + common.getMonthToMon(now_date.getMonth());
  logmsg("============next_year_month============"+next_year_month)
  logmsg("============last_year_month============"+last_year_month)

  //查询预设额度
  var hainan_basequery = $.queryService.select("basequery").eq("query_type","HAINAN_INVOICING_QUOTA").findAll();
  logmsg("============hainan_basequery============"+hainan_basequery);
  if (hainan_basequery.size() > 0) {
    for (var i = 0; i < hainan_basequery.length; i++) {
      var new_invoicing_quota = hainan_basequery[i].des;
      var invoicing_quota = parseFloat(hainan_basequery[i].des);  //月额度

      var next_hainan_invoicing_quota = $.queryService.select("hainan_invoicing_quota").eq("year_month",next_year_month).findAll();
      logmsg("============next_hainan_invoicing_quota============"+next_hainan_invoicing_quota)
      if (next_hainan_invoicing_quota.size() <= 0) {
        var next_insert_sql = "INSERT INTO TRI_HAINAN_INVOICING_QUOTA (ID,year_month,invoicing_quota,used_quota,INSERT_DATE)(SELECT SEQ_HAINAN_INV_ID.NEXTVAL, '"+ next_year_month +"', "+ invoicing_quota +", 0, SYSDATE -1/3 FROM DUAL)";
        logmsg("============next_insert_sql============"+next_insert_sql);
        $.queryService.jdbcTemplate.update(next_insert_sql);
      }

      var last_hainan_invoicing_quota = $.queryService.select("hainan_invoicing_quota").eq("year_month",last_year_month).findAll();
      logmsg("============last_hainan_invoicing_quota============"+last_hainan_invoicing_quota)
      if (last_hainan_invoicing_quota.size() <= 0) {
        var next_insert_sql = "INSERT INTO TRI_HAINAN_INVOICING_QUOTA (ID,year_month,invoicing_quota,used_quota,INSERT_DATE)(SELECT SEQ_HAINAN_INV_ID.NEXTVAL, '"+ last_year_month +"', "+ invoicing_quota +", 0, SYSDATE -1/3 FROM DUAL)";
        logmsg("============next_insert_sql============"+next_insert_sql);
        $.queryService.jdbcTemplate.update(next_insert_sql);
      }
    }
  }
  logmsg("==================hainan_invoicing_quota_task==========结束======")
}
