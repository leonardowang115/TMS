var InetAddress = Java.type("java.net.InetAddress");

function logmsg(msg){
	common.getLogger("elane_handler").info(msg);
}
/*otm调用运输地点同步接口*/
httpHandlers.otmUpdateLocationToElane = function($, httpRequest, httpResponse) {
  logmsg("========otmUpdateLocationToElane=======")
	var location_gid = httpRequest.getParameter('LOCATION_GID');
	logmsg("========location_gid=======" + location_gid);
  var hadnler_result = common.hashMap();
  var handler_data = common.hashMap();

  try {
    var data = $.queryService.select("location").eq("location_gid",location_gid).find();
    var fenceMap = common.hashMap();

    var fenceType = '12';// 默认为其他
    var appId = $.queryService.select("preference").eq("key", "elane.fence.app-id").find().value;
    var appSecret = $.queryService.select("preference").eq("key", "elane.fence.app-secret").find().value;

    if(common.isNullOrEmpty(data.attribute5)){
      throw "地点类型不能为空！"
    }
    if(common.isNullOrEmpty(data.location_name)){
      throw "地点名称不能为空！"
    }
    if(common.isNullOrEmpty(data.description)){
      throw "地点详细地址不能为空！"
    }

    if(data.attribute5 == "仓库工厂"){
      fenceType = "5";// 对应亿海蓝工厂
    }else if(data.attribute5 == "仓库"){
      fenceType = "4";// 对应亿海蓝仓库
    }else if(data.attribute5 == "客商"){
      fenceType = "12";// 对应亿海蓝其他
    }else if(data.attribute5 == "交通港"){
      fenceType = "1";// 对应亿海蓝港口
    }
    fenceMap.put("fenceType", fenceType);// 地点类型
    fenceMap.put("name", data.location_name);// 地点名称
    fenceMap.put("pointPlaceDetail", data.description);// 地点详细地址
    fenceMap.put("appId", appId);// 亿海蓝应用id

    if (!common.isNullOrEmpty(data.attribute14)){
      fenceMap.put("fenceNo", data.attribute14)
    }
    if (!common.isNullOrEmpty(data.path)){
      fenceMap.put("path", data.path)
    }
    if (!common.isNullOrEmpty(data.radius)){
      fenceMap.put("radius", data.radius)
    }
    if (!common.isNullOrEmpty(data.shape)){
      fenceMap.put("shape", data.shape)
    }

    var sign = common.createFenceSign(fenceMap, appSecret)// 生成电子围栏签名

    fenceMap.put("sign", sign);
    var result = $.getSpringBean("AdapterProtocolService").output(null, "update_location_to_elane", fenceMap);
    result = JSON.parse(result);
    logmsg("the result is "+common.toJson(result))
    if(result.status == "0"){
      if (common.isNullOrEmpty(data.attribute14)){
        data.put("attribute14", result.data.fenceNo)
      }
      var fenceLabel = $.getSpringBean("choiceService").getLabel("elaneFenceStatus", result.data.fenceStatus);
      data.put("attribute15", fenceLabel);
      data.put("radius", result.data.radius);
      data.put("shape", result.data.shape);
      data.put("path", result.data.path);
      if (!common.isNullOrEmpty(result.data.lat)){
        data.put("elane_lat", result.data.lat)
      }
      if (!common.isNullOrEmpty(result.data.lng)){
        data.put("elane_lng", result.data.lng)
      }
      $.queryService.update("location", data);
      // response.message = "运输地点同步成功";
    }else{
      // response.message = "运输地点同步失败";
      if(result.msg){
        // response.message = "亿海蓝系统："+result.msg;
        throw "亿海蓝系统："+result.msg;
      }else {
        throw "运输地点同步失败";
      }
      // response.messageType= "error";
    }

    //构造返回数据
		handler_data.put("code","200");
		handler_data.put("msg","success");
		handler_data.put("description","运输地点同步成功");
		hadnler_result.put("result",handler_data)
		var response_data = common.toJson(hadnler_result)
  } catch (e) {
    logmsg("============e==============" +e);
    //构造返回数据
    handler_data.put("code","400");
    handler_data.put("msg","fail");
    handler_data.put("description",e);

    hadnler_result.put("result", handler_data)
    var response_data = common.toJson(hadnler_result)
  } finally {
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(response_data)
  }
}

/**/
httpHandlers.otmSetElaneFence = function($, httpRequest, httpResponse) {
  logmsg("========otmSetElaneFence=======")
  var location_gid = httpRequest.getParameter('LOCATION_GID');
  logmsg("========location_gid=======" + location_gid);
  var logwireHost = $.preferenceService.getString("LogwireHost", null, null);
  var otmHost = $.preferenceService.getString("OtmHost", null, null);
  var hadnler_result = common.hashMap();
  var handler_data = common.hashMap();

  try {
    var list = $.queryService.select("location").eq("location_gid",location_gid).findAll();
    if (list.size() <= 0) {
      throw '查不到勾选的运输地点数据，请刷新后重试'
    }
    var data = list[0];

    var locationGid = data.location_gid;
  	var fenceNo = data.attribute14;

		/*var inetAddress = InetAddress.getLocalHost();
		logmsg("==========inetAddress=========" + inetAddress);
		var host = '10.40.38.130';
		if (inetAddress.toString().indexOf('217') >= 0) {
			host = '10.32.140.217'
		}
		// 开发环境
		var url = "http://"+ host +":7778/GC3/bridge.jsp?to=http://"+ host +":8888/otm/l/elaneLocationPage/edit" + "?id=" + encodeURIComponent(locationGid) + "%26doorNo=" + encodeURIComponent(fenceNo);
		*/
    var url = otmHost +"/GC3/bridge.jsp?to=http://otmlw.trinasolar.com/otm/l/elaneLocationPage/edit" + "?id=" + encodeURIComponent(locationGid) + "%26doorNo=" + encodeURIComponent(fenceNo);
		if (otmHost.indexOf('otm.trinasolar')<0) {
			url = otmHost +"/GC3/bridge.jsp?to="+ logwireHost +"/otm/l/elaneLocationPage/edit" + "?id=" + encodeURIComponent(locationGid) + "%26doorNo=" + encodeURIComponent(fenceNo);
		}

        // 测试环境
		// var url = "http://10.32.140.217:7778/GC3/bridge.jsp?to=http://10.32.140.217:8888/otm/l/elaneLocationPage/edit" + "?id=" + encodeURIComponent(locationGid) + "%26doorNo=" + encodeURIComponent(fenceNo);
    logmsg("========url=======" + url);
  	data.put("attribute15", "地点待同步");
  	$.queryService.update("location", data, "attribute15");
    // 跳转页面
    httpResponse.setStatus(301);
  	httpResponse.sendRedirect(url);

    //跳转页面
    // httpResponse.setStatus(301);
    // otmUrl = "http://10.40.38.130:7778/GC3/bridgex.jsp?to=http://wxtest.cmal.com.cn:8090/otm/l/shipInfoSearch?id=" + encodeURIComponent(powerUnit);
    // httpResponse.sendRedirect(otmUrl);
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
