function logmsg(msg){
    common.getLogger("********tm_settlement_task.js********").info(msg)
}
var Collectors = Java.type("java.util.stream.Collectors");
//CMBU国内待物流审批的结算单
tasks.costCnApprovedSendMail = function ($, taskContext, args) {
  logmsg("==================costCnApprovedSendMail开始================")
  var cn_ser = $.queryService.select("tm_cmbu_inland_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").orderBy("bl_no", true).findAll();
  logmsg("========cn_ser=======" + cn_ser)
  costSendLogMail($,cn_ser,'CMBU-INLAND');
  logmsg("==================costCnApprovedSendMail结束================")
}

//CMBU国际待物流审批的结算单
tasks.costHwApprovedSendMail = function ($, taskContext, args) {
  logmsg("==================costHwApprovedSendMail开始================")
  var cn_ser1 = $.queryService.select("tm_cmbu_oversea_settlement_query").eq("settlement_stage","TRINA.LOG_AUDIT").orderBy("bl_no", true).findAll();
  logmsg("========cn_ser1=======" + cn_ser1)
  costSendLogMail($,cn_ser1,'CMBU-OVERSEA');
  logmsg("==================costHwApprovedSendMail结束================")
}

function costSendLogMail($, rows, type) {//结算单发送邮件定时任务function
  logmsg("==================costSendLogMail开始================")
	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
    logmsg("======otmHost=====" + otmHost);
  //1、按处理人分组--创建人
  // logmsg("========rows=======" + rows)
  var group_by_insert_user = common.hashMap();
  for (var j = 0; j < rows.length; j++) {
    // logmsg("========rows[j]=======" + rows[j])
    if (!group_by_insert_user[rows[j].get("insert_user")]) {
      var list = common.arrayList();
      list.add(rows[j]);
      group_by_insert_user[rows[j].get("insert_user")] = list;
    }else {
      group_by_insert_user[rows[j].get("insert_user")].add(rows[j])
    }
  }
  // logmsg("=========group_by_insert_user=========" + group_by_insert_user);
  //2、遍历group_by_insert_user分别给审核人发送邮件;
  for (var key in group_by_insert_user) {
    //2.1、获取收件人邮箱，有邮箱继续执行本次循环，无邮箱则进行下一次循环
    var emailList = common.arrayList();//接收邮箱列表
    var userData = $.queryService.select("user").eq("user_gid",key).findAll();
    for (var i = 0; i < userData.length; i++) {
      if (!common.isNullOrEmpty(userData[i].email)) {
        emailList.add(userData[i].email)
      }
    }
    logmsg("=========emailList=====1=====" + emailList);
    if (otmHost.indexOf('otms.trinasolar')<0) {
			emailList.clear()
      emailList.add("ian.gao@greaconsulting.com");//gaoyang测试账号
		}
    logmsg("=========emailList=====2=====" + emailList);

    //2.2、构造邮件内容
    // logmsg("=========key=========" + key);
    var list1 = group_by_insert_user.get(key)
    var group_by_attribute1 = common.hashMap();
    var title="结算单审核提醒";
    if (otmHost.indexOf('otms.trinasolar')<0) {
			title = '【测试】' + title;
		}
    var handUrl = "https://otms.trinasolar.com/";
    if (type == 'CMBU-INLAND') {
      handUrl = 'https://otms.trinasolar.com/#/l/tm_cmbu_inland_settlement_search'
    }else if (type == 'CMBU-OVERSEA') {
      handUrl = 'https://otms.trinasolar.com/#/l/tm_cmbu_oversea_settlement_search'
    }
    var content = "您好！您有以下结算单已通过承运商审核，请及时处理(处理地址:"+ handUrl +")：\n\t"
    content = content + "<table cellspacing='0' cellpadding='0' border='1px'><tr><th>提单号</th><th>订舱/托书号</th><th>运单号</th><th>PI号</th><th>承运商简称</th><th>目的地</th></tr>"
    for (var k = 0; k < list1.length; k++) {
      content = content + "<tr><td>"+ list1[k].bl_no +"</td><td>"+ (common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no) +"</td><td>"+ list1[k].shipment_no +"</td><td>"+ list1[k].pi_no +"</td><td>"+ list1[k].carrier +"</td><td>"+ list1[k].dest_location_name +"</td></tr>"
    }
    content = content + "</table>"
    content = content + "谢谢！"

    //2.3、发送邮件
    var ccList = common.arrayList();
    messageEmailService.sendNoAtt(title, content, emailList, ccList, "eu_email_account")
    // common.sendEmail($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, list1, fileName);
  }
  logmsg("==================costSendLogMail结束================")
}

//分摊结果匹配会计科目等
tasks.tm_settlement_cost_share_match = function($, taskContext, args) {
  var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_settlement").ne("is_match","1").eq("sp__settlement_stage","TRINA.FIN_AUDIT").find(0,200)
  logmsg("============查到的结果为==========="+common.toJson(settlement_cost_share_list))
  if(settlement_cost_share_list.size()>0){
    var map = settlement_cost_share_list.stream().collect(Collectors.groupingBy(function (row) {
      return row.sp__execute_bu==null?"":row.sp__execute_bu
    }));
    map.forEach(function (key,list){
      var check_map=common.hashMap()
      var check_map2=common.hashMap()
      logmsg("====开始匹配")
      common.match_tax_rate_erp_type($,list,key)
      common.match_budget_id($,list,check_map,check_map2,key)
      list.forEach(function (settlement){
        settlement.put("is_match","1")
      })
      $.queryService.batchUpdate("tm_settlement_cost_share", list,"is_match")
    })
  }

}


//国内支架自动生成对账单任务
tasks.tm_tbu_inland_checkbook_generate_task = function($, taskContext, args) {
  try {
    common.tm_checkbook_create($, '国内', 'TBU')
  } catch (e) {
    logmsg("====国内支架自动生成对账单任务报错"+e)
    var update_cost_sql="update tri_tm_settlement_cost set checkbook=null where checkbook='2' and execute_bu='TBU'";
    logmsg("国内支架更新费用明细标识sql为"+update_cost_sql)
    $.queryService.jdbcTemplate.update(update_cost_sql);

    var update_cost_share_sql="update tri_tm_settlement_cost_share set checkbook=null where checkbook='2' and execute_bu='TBU'";
    logmsg("国内支架更新分摊结果标识sql为"+update_cost_sql)
    $.queryService.jdbcTemplate.update(update_cost_share_sql);
  }
}
//国际支架自动生成对账单任务
tasks.tm_tbu_oversea_checkbook_generate_task = function($, taskContext, args) {
  try {
    common.tm_checkbook_create($, '国际', 'TBU')
  } catch (e) {
     logmsg("====国际支架自动生成对账单任务报错"+e)
    var update_cost_sql="update tri_tm_settlement_cost set checkbook=null where checkbook='3' and execute_bu='TBU'";
    logmsg("国际支架更新费用明细标识sql为"+update_cost_sql)
    $.queryService.jdbcTemplate.update(update_cost_sql);

    var update_cost_share_sql="update tri_tm_settlement_cost_share set checkbook=null where checkbook='3' and execute_bu='TBU'";
    logmsg("国际支架更新分摊结果标识sql为"+update_cost_sql)
    $.queryService.jdbcTemplate.update(update_cost_share_sql);
  }
}

//国内组件自动生成对账单任务
tasks.tm_cmbu_inland_checkbook_generate_task = function($, taskContext, args) {
  try {
    common.tm_checkbook_create($, '国内', 'CMBU')
  } catch (e) {
    logmsg("====国内组件自动生成对账单任务报错"+e)
    var update_cost_sql="update tri_tm_settlement_cost set checkbook=null where checkbook='2' and execute_bu='CMBU'";
    logmsg("国内组件更新费用明细标识sql为"+update_cost_sql)
    $.queryService.jdbcTemplate.update(update_cost_sql);

    var update_cost_share_sql="update tri_tm_settlement_cost_share set checkbook=null where checkbook='2' and execute_bu='CMBU'";
    logmsg("国内组件更新分摊结果标识sql为"+update_cost_sql)
    $.queryService.jdbcTemplate.update(update_cost_share_sql);
  }
}
//国际组件自动生成对账单任务
tasks.tm_cmbu_oversea_checkbook_generate_task = function($, taskContext, args) {
  try {
    common.tm_checkbook_create($, '国际', 'CMBU')
  } catch (e) {
    logmsg("====国际组件自动生成对账单任务报错"+e)
    var update_cost_sql="update tri_tm_settlement_cost set checkbook=null where checkbook='3' and execute_bu='CMBU'";
    logmsg("国际组件更新费用明细标识sql为"+update_cost_sql)
    $.queryService.jdbcTemplate.update(update_cost_sql);

    var update_cost_share_sql="update tri_tm_settlement_cost_share set checkbook=null where checkbook='3' and execute_bu='CMBU'";
    logmsg("国际组件更新分摊结果标识sql为"+update_cost_sql)
    $.queryService.jdbcTemplate.update(update_cost_share_sql);
  }
}