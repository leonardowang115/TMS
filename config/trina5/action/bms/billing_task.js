function logmsg(msg) {
    common.getLogger("**********billing_task.js**********").info(msg);
}

//定时重新计费失败、未计费的CMBU运单
tasks.rebillingCmbuBs = function($, taskContext, args){
  logmsg("===============rebillingCmbuBs==============start===========")
  var selectSql1 = "select * from tri_tm_shipment t where t.complete_status = 'NEW' and t.rate1 = 'F' and (t.rate_exception1 <> '计费成功，无计费结果' or t.rate_exception1 is null) and t.execute_bu = 'CMBU' and to_char(t.insert_date, 'yymmdd') > '250418'";
  logmsg("===============selectSql1==============" + selectSql1);
  var selectList = $.queryService.jdbcTemplate.queryForList(selectSql1);
  logmsg("===============selectList.length==============" + selectList.length);
  if (selectList.length > 0) {
    try {
        //调用计费方法
        common.tm_shipment_billing2($, selectList);
    } catch (e) {
        logmsg("========调用计费方法e=======:"+e)
    }
  }
  logmsg("===============rebillingCmbuBs===============end============")
}

//定时重新计费失败、未计费的MMBU运单
tasks.rebillingMmbuBs = function($, taskContext, args){
  logmsg("===============rebillingMmbuBs==============start===========")
  var selectSql1 = "select * from tri_tm_shipment t where t.complete_status = 'NEW' and t.rate1 = 'F' and (t.rate_exception1 <> '计费成功，无计费结果' or t.rate_exception1 is null) and t.execute_bu = 'MMBU' and to_char(t.insert_date, 'yymmdd') > '250418'";
  logmsg("===============selectSql1==============" + selectSql1);
  var selectList = $.queryService.jdbcTemplate.queryForList(selectSql1);
  logmsg("===============selectList.length==============" + selectList.length);
  if (selectList.length > 0) {
    try {
        //调用计费方法
        common.tm_shipment_billing2($, selectList);
    } catch (e) {
        logmsg("========调用计费方法e=======:"+e)
    }
  }
  logmsg("===============rebillingMmbuBs===============end============")
}

//定时重新计费失败、未计费的TBU运单
tasks.rebillingtbuBs = function($, taskContext, args){
  logmsg("===============rebillingtbuBs==============start===========")
  var selectSql1 = "select * from tri_tm_shipment t where t.complete_status = 'NEW' and t.rate1 = 'F' and (t.rate_exception1 <> '计费成功，无计费结果' or t.rate_exception1 is null) and t.execute_bu = 'TBU' and to_char(t.insert_date, 'yymmdd') > '250418'";
  logmsg("===============selectSql1==============" + selectSql1);
  var selectList = $.queryService.jdbcTemplate.queryForList(selectSql1);
  logmsg("===============selectList.length==============" + selectList.length);
  if (selectList.length > 0) {
    try {
        //调用计费方法
        common.tm_shipment_billing2($, selectList);
    } catch (e) {
        logmsg("========调用计费方法e=======:"+e)
    }
  }
  logmsg("===============rebillingtbuBs===============end============")
}

//定时重新计费失败、未计费的ESBU运单
tasks.rebillingEsbuBs = function($, taskContext, args){
  logmsg("===============rebillingEsbuBs==============start===========")
  var selectSql1 = "select * from tri_tm_shipment t where t.complete_status = 'NEW' and t.rate1 = 'F' and (t.rate_exception1 <> '计费成功，无计费结果' or t.rate_exception1 is null) and t.execute_bu = 'ESBU' and to_char(t.insert_date, 'yymmdd') > '250418'";
  logmsg("===============selectSql1==============" + selectSql1);
  var selectList = $.queryService.jdbcTemplate.queryForList(selectSql1);
  logmsg("===============selectList.length==============" + selectList.length);
  if (selectList.length > 0) {
    try {
        //调用计费方法
        common.tm_shipment_billing2($, selectList);
    } catch (e) {
        logmsg("========调用计费方法e=======:"+e)
    }
  }
  logmsg("===============rebillingEsbuBs===============end============")
}
