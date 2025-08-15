function logmsg(msg) {
    common.getLogger("**********abnormal_task.js**********").info(msg);
}

//承运商异常审批邮件提醒
tasks.abnormalServSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalServSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.SER_AUDIT").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, "DEFAULT.SERVPROV_PORTAL");
  }
  logmsg("==================abnormalServSendMail结束================")
}

//CMBU组件国内物流异常审批邮件提醒
tasks.abnormalCmbuInlandLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalCmbuInlandLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国内").eq("execute_bu", "CMBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.CMBU_INLAND_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalCmbuInlandLogSendMail结束================")
}

//CMBU组件国际物流异常审批邮件提醒
tasks.abnormalCmbuOverseaLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalCmbuOverseaLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国际").eq("execute_bu", "CMBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.CMBU_OVERSEA_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalCmbuOverseaLogSendMail结束================")
}

//CMBU组件单证关务异常审批邮件提醒
tasks.abnormalCmbuCusSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalCmbuCusSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.CUSTOMOS_AUDIT").eq("execute_bu", "CMBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  // var roleNameList = common.arrayList();
  // roleNameList.add("DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, "DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS");
  }
  logmsg("==================abnormalCmbuCusSendMail结束================")
}

//CMBU组件物流计划(交付)异常审批邮件提醒
tasks.abnormalCmbuPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalCmbuPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").eq("execute_bu", "CMBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.CMBU_LOGISTICS_PIAN");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalCmbuPurSendMail结束================")
}

function abnormalSendMail($, rows, roleNameList) {
  logmsg("==================abnormalSendMail开始================")
	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
  var emailList = common.arrayList();
  logmsg("======otmHost=====" + otmHost);
  //根据角色获取用户邮箱
  if (roleNameList == "DEFAULT.SERVPROV_PORTAL") {
    //1、承运商邮件
    var listByCarrier = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
      if (!common.isNullOrEmpty(rows[i].carrier_id)) {
        if (!listByCarrier[rows[i].carrier_id]) {
          var list = common.arrayList();
          list.add(rows[i].carrier_id);
          listByCarrier.put(rows[i].carrier_id, list);
        }else {
          listByCarrier[rows[i].carrier_id].add(rows[i]);
        }
      }
    }
    //1.1、遍历分组分别给被承运商发送邮件
    for (var key in listByCarrier) {
      var servEmailList = common.arrayList();
      var list1 = listByCarrier.get(key);
      if (list1.length > 0) {
        var emailListSqlList = $.queryService.select("md_contact_query").eq("party_id", key).findAll();
        for (var l = 0; l < emailListSqlList.length; l++) {
          if (!common.isNullOrEmpty( emailListSqlList[l].email)) {
            var ser_address_list = emailListSqlList[l].email.toString().split(",");
            logmsg("=========ser_address_list=========" + ser_address_list);
            for (var m = 0; m < ser_address_list.length; m++) {
              servEmailList.add(ser_address_list[m]);
            }
          }
        }

        logmsg("=========servEmailList=====1=====" + servEmailList);
        if (otmHost.indexOf('otms.trinasolar')<0) {
          servEmailList.clear()
          servEmailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
        }
        logmsg("=========servEmailList=====2=====" + servEmailList);

        //1.2、构造邮件内容
        if (servEmailList.length > 0) {
          var title="异常管理审核提醒";
          if (otmHost.indexOf('otms.trinasolar')<0) {
            title = '【测试】' + title;
          }
          var handUrl = "https://otms.trinasolar.com/#/l/tm_abnormal_event_search";
          var content = "您好！您有以下异常待审批，请及时处理(处理地址:"+ handUrl +")：\n\t"
          content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>提单号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>订舱号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>异常代码</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>基础单号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>运单号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>承运商简称</th></tr>"
          for (var k = 0; k < list1.length; k++) {
            var bl_no = common.isNullOrEmpty(list1[k].bl_no) ? '' : list1[k].bl_no;
            var booking_no = common.isNullOrEmpty(common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no) ? '' : (common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no);
            var code = common.isNullOrEmpty(list1[k].code) ? '' : list1[k].code;
            var order_base_no = common.isNullOrEmpty(list1[k].order_base_no) ? '' : list1[k].order_base_no;
            var shipment_no = common.isNullOrEmpty(list1[k].shipment_no) ? '' : list1[k].shipment_no;
            var carrier_name = common.isNullOrEmpty(list1[k].carrier_name) ? '' : list1[k].carrier_name;
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ bl_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ booking_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ code +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ order_base_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ shipment_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ carrier_name +"</td></tr>"
          }
          content = content + "</table>"
          content = content + "谢谢！"

          //2.2、发送邮件
          var ccList = common.arrayList();
          messageEmailService.sendNoAtt(title, content, servEmailList, ccList, "eu_email_account")
        }else {
          // throw '无承运商'+ list1[0].carrier_name +'的联系邮箱'
          logmsg('==================无承运商['+ list1[0].carrier_name +']的联系邮箱================')
        }
      }
    }
  }else if (roleNameList == "DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS") {
    //2、组件单证关务按销售区域分组发送邮件
    var listBySalesArea = common.hashMap();
    logmsg("======rows=====" + rows);
    for (var i = 0; i < rows.length; i++) {
      if (!common.isNullOrEmpty(rows[i].sales_area)) {
        if (!listBySalesArea[rows[i].sales_area]) {
          var list = common.arrayList();
          list.add(rows[i]);
          listBySalesArea.put(rows[i].sales_area, list);
        }else {
          listBySalesArea[rows[i].sales_area].add(rows[i]);
        }
      }
    }
    //2.1、查询参数配置获取
    var cusEmailList = $.queryService.select("md_base_data").eq("query_type", "SALES_AREA_TO_CUS_EMAIL").eq("execute_bu", "CMBU").isNotNull("des").findAll();
    var cusEmailListBySalesArea = common.hashMap();
    for (var i = 0; i < cusEmailList.length; i++) {
      if (!cusEmailListBySalesArea[cusEmailList[i].sou1]) {
        var list = common.arrayList();
        list.add(cusEmailList[i].des);
        cusEmailListBySalesArea.put(cusEmailList[i].sou1, list);
      }else {
        cusEmailListBySalesArea[cusEmailList[i].sou1].add(cusEmailList[i].des)
      }
    }
    //2.2、遍历分组分别给被关务发送邮件
    logmsg("======listBySalesArea=====" + listBySalesArea);
    for (var key in listBySalesArea) {
      var cusEmailList = common.arrayList();
      var list1 = listBySalesArea.get(key);
      logmsg("======list1=====" + list1);
      if (list1.length > 0) {
        if (!common.isNullOrEmpty(cusEmailListBySalesArea.get(key))) {
          cusEmailList.addAll(cusEmailListBySalesArea.get(key));
        }

        logmsg("=========cusEmailList=====1=====" + cusEmailList);
        if (otmHost.indexOf('otms.trinasolar')<0) {
          cusEmailList.clear()
          cusEmailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
        }
        logmsg("=========cusEmailList=====2=====" + cusEmailList);

        //1.2、构造邮件内容
        if (cusEmailList.length > 0) {
          var title="异常管理审核提醒";
          if (otmHost.indexOf('otms.trinasolar')<0) {
            title = '【测试】' + title;
          }
          var handUrl = "https://otms.trinasolar.com/#/l/tm_abnormal_event_search";
          var content = "您好！您有以下异常待审批，请及时处理(处理地址:"+ handUrl +")：\n\t"
          content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>提单号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>订舱号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>异常代码</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>基础单号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>运单号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>承运商简称</th></tr>"
          for (var k = 0; k < list1.length; k++) {
            var bl_no = common.isNullOrEmpty(list1[k].bl_no) ? '' : list1[k].bl_no;
            var booking_no = common.isNullOrEmpty(common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no) ? '' : (common.isNullOrEmpty(list1[k].booking_no) ? list1[k].bl_no : list1[k].booking_no);
            var code = common.isNullOrEmpty(list1[k].code) ? '' : list1[k].code;
            var order_base_no = common.isNullOrEmpty(list1[k].order_base_no) ? '' : list1[k].order_base_no;
            var shipment_no = common.isNullOrEmpty(list1[k].shipment_no) ? '' : list1[k].shipment_no;
            var carrier_name = common.isNullOrEmpty(list1[k].carrier_name) ? '' : list1[k].carrier_name;
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ bl_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ booking_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ code +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ order_base_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ shipment_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ carrier_name +"</td></tr>"
          }
          content = content + "</table>"
          content = content + "谢谢！"

          //2.2、发送邮件
          var ccList = common.arrayList();
          messageEmailService.sendNoAtt(title, content, cusEmailList, ccList, "eu_email_account")
        }else {
          // throw '无销售区域['+ key +']对应的关务联系邮箱'
          logmsg('==================无销售区域['+ key +']对应的关务联系邮箱================')
        }
      }
    }
  }else if (roleNameList.length > 0) {
    //3、除承运商的业务邮件
    var userSelectSql = "select t.user_xid,t.email from tri_user t left join tri_user_role_grant a on a.user_gid = t.user_gid where t.default_role_gid in "+roleNameList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+ " or a.role_gid in "+roleNameList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','");
    logmsg("======userSelectSql=====" + userSelectSql);
    var userList = $.queryService.jdbcTemplate.queryForList(userSelectSql);
    var emailSet = new java.util.HashSet();
    for (var i = 0; i < userList.length; i++) {
      if(!common.isNullOrEmpty(userList[i].email)){
        emailSet.add(userList[i].email);
      }
    }

    emailSet.forEach(function(email){
      emailList.add(email);
    })

    logmsg("=========emailList=====1=====" + emailList);
    if (otmHost.indexOf('otms.trinasolar')<0) {
      emailList.clear()
      emailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
    }
    logmsg("=========emailList=====2=====" + emailList);

    //3.1、构造邮件内容
    if (emailList.length > 0) {
      var title="异常管理审核提醒";
      if (otmHost.indexOf('otms.trinasolar')<0) {
        title = '【测试】' + title;
      }
      var handUrl = "https://otms.trinasolar.com/#/l/tm_abnormal_event_search";
      var content = "您好！您有以下异常已通过上一级审核，请及时处理(处理地址:"+ handUrl +")：\n\t"
      content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>提单号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>订舱号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>异常代码</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>基础单号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>运单号</th><th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>承运商简称</th></tr>"
      for (var k = 0; k < rows.length; k++) {
        var bl_no = common.isNullOrEmpty(rows[k].bl_no) ? '' : rows[k].bl_no;
        var booking_no = common.isNullOrEmpty(common.isNullOrEmpty(rows[k].booking_no) ? rows[k].bl_no : rows[k].booking_no) ? '' : (common.isNullOrEmpty(rows[k].booking_no) ? rows[k].bl_no : rows[k].booking_no);
        var code = common.isNullOrEmpty(rows[k].code) ? '' : rows[k].code;
        var order_base_no = common.isNullOrEmpty(rows[k].order_base_no) ? '' : rows[k].order_base_no;
        var shipment_no = common.isNullOrEmpty(rows[k].shipment_no) ? '' : rows[k].shipment_no;
        var carrier_name = common.isNullOrEmpty(rows[k].carrier_name) ? '' : rows[k].carrier_name;
        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ bl_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ booking_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ code +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ order_base_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ shipment_no +"</td><td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;'>"+ carrier_name +"</td></tr>"
      }
      content = content + "</table>"
      content = content + "谢谢！"

      //3.2、发送邮件
      var ccList = common.arrayList();
      messageEmailService.sendNoAtt(title, content, emailList, ccList, "eu_email_account")
    }else {
      // throw '无角色'+ roleNameList +'的用户邮箱'
      logmsg('==================无角色['+ roleNameList +']的用户邮箱================')
    }
  }else {
    // throw '无角色信息，无法获取邮箱'
    logmsg('==================无角色信息，无法获取邮箱================')
  }
  logmsg("==================abnormalSendMail结束================")
}

//TBU支架国内物流异常审批邮件提醒
tasks.abnormalTbuInlandLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalTbuInlandLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国内").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.TBU_INLAND_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalTbuInlandLogSendMail结束================")
}

//TBU支架国际物流异常审批邮件提醒
tasks.abnormalTbuOverseaLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalTbuOverseaLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国际").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.TBU_OVERSEA_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalTbuOverseaLogSendMail结束================")
}

//TBU支架单证关务异常审批邮件提醒
tasks.abnormalTbuCusSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalTbuCusSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.CUSTOMOS_AUDIT").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.TBU_DOCUMENTS_CUSTOMS_AFFAIRS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalTbuCusSendMail结束================")
}

//TBU支架国内采购异常审批邮件提醒
tasks.abnormalTbuInlandPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalTbuInlandPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").llike("order_type", "国内").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.TBU_INLAND_SOURCING");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalTbuInlandPurSendMail结束================")
}

//TBU支架国际采购异常审批邮件提醒
tasks.abnormalTbuOverseaPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalTbuOverseaPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").llike("order_type", "国际").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.TBU_OVERSEA_SOURCING");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalTbuOverseaPurSendMail结束================")
}


//MMBU主材国内物流异常审批邮件提醒
tasks.abnormalMmbuLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalMmbuLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.MMBU_INLAND_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalMmbuLogSendMail结束================")
}

//MMBU主材国内采购异常审批邮件提醒
tasks.abnormalMmbuPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalMmbuPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").eq("execute_bu", "TBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.MMBU_INLAND_SOURCING");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalMmbuPurSendMail结束================")
}



//ESBU储能国内物流异常审批邮件提醒
tasks.abnormalEsbuInlandLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalEsbuInlandLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国内").eq("execute_bu", "ESBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.ESBU_INLAND_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalEsbuInlandLogSendMail结束================")
}

//ESBU储能国际物流异常审批邮件提醒
tasks.abnormalEsbuOverseaLogSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalEsbuOverseaLogSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.LOG_AUDIT").llike("order_type", "国际").eq("execute_bu", "ESBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.ESBU_OVERSEA_LOGISTICS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalEsbuOverseaLogSendMail结束================")
}

//ESBU储能单证关务异常审批邮件提醒
tasks.abnormalEsbuCusSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalEsbuCusSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.CUSTOMOS_AUDIT").eq("execute_bu", "ESBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.ESBU_DOCUMENTS_CUSTOMS_AFFAIRS");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalEsbuCusSendMail结束================")
}

//ESBU储能国内采购异常审批邮件提醒
tasks.abnormalEsbuInlandPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalEsbuInlandPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").llike("order_type", "国内").eq("execute_bu", "ESBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  roleNameList.add("DEFAULT.ESBU_INLAND_SOURCING");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalEsbuInlandPurSendMail结束================")
}

//ESBU储能国际采购异常审批邮件提醒
tasks.abnormalEsbuOverseaPurSendMail = function ($, taskContext, args) {
  logmsg("==================abnormalEsbuOverseaPurSendMail开始================")
  var dataList = $.queryService.select("tm_abnormal_event_query").eq("processing_stage","TRINA.PUR_AUDIT").llike("order_type", "国际").eq("execute_bu", "ESBU").orderBy("bl_no", true).findAll();
  logmsg("========dataList=======" + dataList);

  var roleNameList = common.arrayList();
  // roleNameList.add("DEFAULT.ESBU_OVERSEA_SOURCING");

  if (dataList.length > 0) {
    abnormalSendMail($, dataList, roleNameList);
  }
  logmsg("==================abnormalEsbuOverseaPurSendMail结束================")
}
