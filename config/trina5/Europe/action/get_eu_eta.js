function logmsg(msg) {
    common.getLogger("**********get_eu_eta.js**********").info(msg);
}


tasks.getEuOrderEtaTask = function ($, taskContext, args) {
  logmsg("=========定时获取四期基础订单的ETA=============");
  var sql = "select orl.bl_no,orr.id,orr.order_no from tri_in_order_line orl left join tri_in_order orr on orl.order_id = orr.id where orr.lane_type in ('Inbound','direct','Outbound') group by orl.bl_no,orr.id,orr.order_no"
  var list = $.queryService.jdbcTemplate.queryForList(sql);
  if (list.length > 0) {
    var requestList = common.arrayList();
    for (var i = 0; i < list.length; i++) {
      requestList.add(list[i].bl_no)
    }
    var returnMap = common.hashMap();
    returnMap.put("result","noData")
    var dataSplitList = common.arrayList();
    var lengthFlag = false;
    if (requestList.length > 500) {
      lengthFlag = true;
      var checkFlag = true;
      //数据量过大，则分批处理
      var requestSplitList = common.arrayList();
      for (var i = 0; i < requestList.length; i++) {
        if (requestSplitList.length >= 500 || i == requestList.length-1) {
          var returnSplitMap = common.getEuOrderEtaFunc($, requestSplitList);
          requestSplitList.clear();
          if (returnSplitMap.result.code == '200') {
            if (!common.isNullOrEmpty(returnSplitMap.result.data) && returnSplitMap.result.data.length > 0) {
              var data1 = returnSplitMap.result.data;
              for (var jj = 0; jj < data1.length; jj++) {
                dataSplitList.add(data1[jj])
              }
              checkFlag = false;
            }
          }else {
            throw '执行失败1'
          }
        }else {
          requestSplitList.add(requestList[i])
        }
      }
      if (checkFlag) {
        throw '执行失败2'
      }
    }else {
      returnMap = common.getEuOrderEtaFunc($, requestList);
    }

    var code = lengthFlag ? "200" : returnMap.result.code;
    var msg = lengthFlag ? "" : returnMap.result.msg;
    var data = lengthFlag ? dataSplitList : returnMap.result.data;
    // var code = returnMap.result.code;
    // var msg = returnMap.result.msg;
    // var data = returnMap.result.data;
    logmsg("=========code=============" + code);
    logmsg("=========msg=============" + msg);
    logmsg("=========data=============" + data);
    if (code == '200' && !common.isNullOrEmpty(data) && data.length > 0) {
      //中间表插表处理
      var deleteSql = "delete from tri_eu_eta_table";
      $.queryService.jdbcTemplate.update(deleteSql);
      var checkMap = common.hashMap();
      var insertList = common.arrayList();
      for (var i = 0; i < data.length; i++) {
        var blNo = common.isNullOrEmpty(data[i].BL_NO) ? data[i].bl_no : data[i].BL_NO
        if (!common.isNullOrEmpty(blNo)) {
          for (var j = 0; j < list.length; j++) {
            if (list[j].bl_no == blNo) {
              // logmsg("=========blNo=======222======" + blNo);
              if (!checkMap.get(list[j].order_no)) {
                var eta = common.isNullOrEmpty(data[i].ETA) ? data[i].eta : data[i].ETA
                // logmsg("=========eta=======111======" + eta);
                eta = eta.toString().split(" ")[0];
                // logmsg("=========eta=======222======" + eta);
                checkMap.put(list[j].order_no, eta);
              }
              list.remove(j);
      				j--;
            }
          }
        }
      }
      for (var key in checkMap) {
        var insertMap = common.hashMap();
        insertMap.put("order_no", key);
        insertMap.put("eta", checkMap.get(key));
        insertList.add(insertMap);
      }
      if (insertList.length > 0) {
        $.queryService.batchInsert("eu_eta_table", insertList);
      }

      //中间表处理完成后更新eta
      var update_sql = "update tri_in_order orr set orr.original_eta = (select teet.eta from tri_eu_eta_table teet where teet.order_no = orr.order_no),orr.eta = (select teet.eta from tri_eu_eta_table teet where teet.order_no = orr.order_no)";
      $.queryService.jdbcTemplate.update(update_sql);
    }else {
      throw '执行失败'
    }
  }
}
tasks.getEuOrderEtaTask.transaction = true;//加入事务控制

common.getEuOrderEtaFunc = function($, blNoList){
  var returnMap = common.hashMap();
  if (blNoList.length > 0) {
    returnMap = common.httpRequest
                  .post("http://otmlw.trinasolar.com/handler/getEtaByBlNo")
                  // .post("http://10.32.140.217:8888/handler/getEtaByBlNo")
                  .bodyText(common.toJson(blNoList), 'application/json', 'UTF-8')
                  .header("Content-Type", "application/json")
                  .timeout(30000) // 调用别人的接口，都需要设置超时任务
                  .send()
    logmsg("=========returnMap.bodyText()=============" + returnMap.bodyText());
    returnMap.contentType("application/json")
    returnMap.charset("utf-8")
    returnMap=JSON.parse(returnMap.bodyText())
    logmsg("=========returnMap=============" + returnMap);
  }
  return returnMap;
}
