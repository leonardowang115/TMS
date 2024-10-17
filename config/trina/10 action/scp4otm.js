var InetAddress = Java.type("java.net.InetAddress");

function logmsg(msg) {
	common.getLogger("***scp4otm.js***").info(msg);
}

// OTM海运运输计划，更新ETA超过原ETA三天内，则发送提醒邮件
actions.check_bs_eta = function($,namespace,request,response){
  logmsg("========check_bs_eta=======")
	var data = request.body.selectedRows[0].header;
  logmsg("=========data==========" + data)

  var ship_gid_list = common.arrayList();
  ship_gid_list.add("TRINA." + data.shipment_xid);
  common.overseaEtaChangeEmailSend($,null,null,ship_gid_list);
}

httpHandlers.otmRedirectToShipmentSearch = function($, httpRequest, httpResponse) {
	logmsg("========otmRedirectToShipmentSearch=======")
	var shipment_gid = httpRequest.getParameter('SHIPMENT_GID');
	logmsg("========shipment_gid=======" + shipment_gid);
	var logwireHost = $.preferenceService.getString("LogwireHost", null, null);
	var otmHost = $.preferenceService.getString("OtmHost", null, null);
	var hadnler_result = common.hashMap();
	var handler_data = common.hashMap();

	try {
		var data = $.queryService.select("shipment").eq("shipment_gid",shipment_gid).find();
		var attribute12 = '';
		var attribute1 = '';
		if (!_isNullOrEmpty(data)) {
			attribute12 = data.attribute12;
			attribute1 = data.attribute1;
		}

		// 首选项地址
		var url = otmHost+ "/GC3/bridge.jsp?to=http://otmlw.trinasolar.com/otm/l/shipment_bl_search" + "?attribute12=" + encodeURIComponent(attribute12) + "&attribute1=" + encodeURIComponent(attribute1);
		if (otmHost.indexOf('otm.trinasolar')<0) {
			url = otmHost+ "/GC3/bridge.jsp?to="+ logwireHost +"/otm/l/shipment_bl_search" + "?attribute12=" + encodeURIComponent(attribute12) + "&attribute1=" + encodeURIComponent(attribute1);
		}

		// var inetAddress = InetAddress.getLocalHost();
		// logmsg("==========inetAddress=========" + inetAddress);
		// var host = '10.40.38.130';
		// if (inetAddress.toString().indexOf('217') >= 0) {
		// 	host = '10.32.140.217'
		// }
		// 开发环境
		// var url = "http://"+ host +":7778/GC3/bridge.jsp?to=http://"+ host +":8888/otm/l/shipment_bl_search" + "?attribute12=" + encodeURIComponent(attribute12) + "&attribute1=" + encodeURIComponent(attribute1);
		// 测试环境
		// var url = "http://10.32.140.217:7778/GC3/bridge.jsp?to=http://10.32.140.217:8888/otm/l/elaneLocationPage/edit" + "?id=" + encodeURIComponent(locationGid) + "%26doorNo=" + encodeURIComponent(fenceNo);
    logmsg("========url=======" + url);
    // 跳转页面
    httpResponse.setStatus(301);
  	httpResponse.sendRedirect(url);

	} catch (e) {
		logmsg("============e==============" +e);
    //构造返回数据
    handler_data.put("code","400");
    handler_data.put("msg","fail");
    handler_data.put("description",e);

    hadnler_result.put("result", handler_data)
    var response_data = common.toJson(hadnler_result)
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(response_data)
	}
}
