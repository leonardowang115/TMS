function logmsg(msg) {
    common.getLogger("**********get_eta_by_bl_no.js**********").info(msg);
}

//五期欧洲订单根据提单号查询eta
httpHandlers.getEtaByBlNo = function ($, httpRequest, httpResponse) {
  logmsg("==========getEtaByBlNo====开始====")
  //1、接收body
  var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
  logmsg("=========bodyJson1==========" + bodyJson)
  var json_list = common.fromJson(bodyJson)
  logmsg("=========json_list==========" + json_list)

  var handler_result = common.hashMap();
  var handler_data = common.hashMap();

  try {
    var getBlEtaList = common.arrayList();

    var blNoList = common.arrayList();
    var blNoStr = "";
    json_list.forEach(function(item){
      if (!common.isNullOrEmpty(item)) {
        logmsg("=========item==========" + item)
        var item1 = item.toString().replaceAll("\"","");
        // blNoList.add(item.toString());
        blNoList.add(item1);
        if (blNoStr == "") {
          blNoStr = "'" + item1 + "'";
        }else {
      		blNoStr = blNoStr + ",'" + item1 + "'";
        }
      }
    })
    // logmsg("=========blNoList==========" + blNoList)
    // logmsg("=========blNoList.length==========" + blNoList.length)
    if (blNoList.length > 0) {
      // getBlEtaList = $.queryService.select("order_base").in("bl_no", blNoList).findAll("bl_no", "eta");
      var getBlEtaSql = "select bl_no,to_char(eta+1/3,'yyyy-mm-dd hh24:mi:ss') as eta from tri_order_base where BL_NO IN ("+ blNoStr +") and eta is not null";
      // logmsg("=========getBlEtaSql==========" + getBlEtaSql)
      getBlEtaList = $.queryService.jdbcTemplate.queryForList(getBlEtaSql)
      // logmsg("=========getBlEtaList==========" + getBlEtaList)
    }
    handler_data.put("code","200");
    handler_data.put("msg","success");
    handler_data.put("data",getBlEtaList);
  } catch (e) {
    handler_data.put("code","400");
    handler_data.put("msg",e);
  } finally {
    handler_result.put("result",handler_data);
    var response_data = common.toJson(handler_result)
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(response_data)
  }
  logmsg("==========getEtaByBlNo====结束====")
}
