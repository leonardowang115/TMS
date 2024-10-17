function logmsg(msg) {
  common.getLogger("adapter.js").info(msg);
}
//物流运输地点信息
actions.loc_otm_to_adapter_to_srm = function($,namespace,request,response){
	var actionData = request.body;
    var rows = actionData.selectedRows;
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    //var bodyMap = common.hashMap();
    var datas = common.arrayList();
    //bodyMap.put("CONTEXT", datas);
	logmsg("======rows的内容为"+common.toJson(rows))
    rows.forEach(function(row) {
    	var data = common.hashMap();
    	var items=$.queryService.select("locationQuery").eq("location_xid",row.header.location_xid).findAll()
		if (items.length){
			data.put("locationXid",row.header.location_xid)
			data.put("locationFullName",items[0].location_name)
			data.put("locationName",items[0].attribute1)
			data.put("isActive",row.header.is_active)
			data.put("description",row.header.address)
			data.put("city",row.header.city)
			data.put("province",items[0].province)
			data.put("country",row.header.country)
			data.put("contacts",items[0].attribute2)
			data.put("tel",items[0].attribute3)
			data.put("email",items[0].attribute4)
			data.put("type",row.header.location_type)
			data.put("zone1",items[0].zone1)
			data.put("insertDate",common.formatDateTime(items[0].insert_date, 'yyyy-MM-dd HH:mm:ss'))
			data.put("insertUser",items[0].insert_user)
			data.put("portCode",items[0].attribute7)
		}
		print("===="+row+"=====")
    	//data.put("LOCATION_DESC", row.header.address);
    	//data.put("ENABLED_FLAG", row.header.is_active);
    	//data.put("LOCATION_NAME", row.header.location_xid);
    	//data.put("LOCATION_TYPE", row.header.location_type);
    	//data.put("LOCATION_COUNTRY", row.header.country);
    	//data.put("LOCATION_CITY", row.header.city);
    	datas.add(data);
    });
	common.location_to_srm_com($,datas)
  common.location_to_srm_old($,rows);
}
/*改之前的地点同步触发*/
/*actions.loc_otm_to_adapter_to_srm = function($,namespace,request,response){
	var actionData = request.body;
	var rows = actionData.selectedRows;
	var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
	var bodyMap = common.hashMap();
	var datas = common.arrayList();
	bodyMap.put("CONTEXT", datas);
	rows.forEach(function(row) {
		var data = common.hashMap();
		print("===="+row+"=====")
		data.put("LOCATION_DESC", row.header.address);
		data.put("ENABLED_FLAG", row.header.is_active);
		data.put("LOCATION_NAME", row.header.location_xid);
		data.put("LOCATION_TYPE", row.header.location_type);
		data.put("LOCATION_COUNTRY", row.header.country);
		data.put("LOCATION_CITY", row.header.city);
		datas.add(data);
	});
	var content = common.toJson(bodyMap);
	print("===="+content+"====");
	var redata = common.hashMap();
	redata.put("content", content);
	adapterProtocolService.output(null, "loc_adapter_to_srm", redata);
}*/
actions.bs_del_to_adapter_to_srm = function($,namespace,request,response){
	var actionData = request.body;
    var rows = actionData.selectedRows;
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var bodyMap = common.hashMap();
    // var datas = common.arrayList();
	rows.forEach(function(row){
		var data = common.hashMap();
		var transaction = row.header.i_transaction_no
		var transaction_data = $.queryService.select ("i_transaction").eq("i_transaction_no",transaction).findAll();
		data.put("shipment_xid",transaction_data[0].object_gid.substring(6))
		data.put("remark",row.header.remark);
		$.queryService.insert("bs_d_wms",data);
		// datas.add(data)
	})
	/* var content = common.toJson(datas)
	var redata = common.hashMap();
    redata.put("content", content);
	print("===="+content+"====");
	logmsg("===="+content+"====");
	adapterProtocolService.output(null,"bs_del_to_wms",redata) */
}

actions.checkbook_line_export = function($,namespace,request,response){

	var line_carriers = new java.util.ArrayList;
	request.body.selectedRows = line_carriers;

	$.getSpringBean(Java.type("logwire.web.service.adapter.AdapterActionProvider").class).doAdaptExport($, namespace, request, response)
}

//每天定时推送运输点到srm
tasks.location_to_srm_task = function($, taskContext, args) {
	logmsg("============location_to_srm_task_start===========")
	//var locations=$.queryService.select("locationQuery").isNull("attribute18").findAll()
    var sql='select location_xid,location_name,attribute1,is_active,description,city,province,country_code3_gid,attribute2,attribute3,attribute4,attribute5,zone1,insert_user,insert_date,attribute7 from location where rownum <=100 and attribute18 is null'
	logmsg("=====执行的sql为"+sql)
	var locations = $.jdbcTemplate.queryForList(sql)
	logmsg("======查询到的数据为"+common.toJson(locations))
	var datas = common.arrayList();
	if (locations.length){
		locations.forEach(function (location) {
			var data = common.hashMap();
			data.put("locationXid",location.location_xid)
			data.put("locationFullName",location.location_name)
			data.put("locationName",location.attribute1)
			data.put("isActive",location.is_active)
			data.put("description",location.description)
			data.put("city",location.city)
			data.put("province",location.province)
			data.put("country",location.country_code3_gid)
			data.put("contacts",location.attribute2)
			data.put("tel",location.attribute3)
			data.put("email",location.attribute4)
			data.put("type",location.attribute5)
			data.put("zone1",location.zone1)
			data.put("insertDate",location.insert_date.toString().substring(0,19))
			data.put("insertUser",location.insert_user)
			data.put("portCode",location.attribute7)
			datas.add(data)
		})
	}
	logmsg("=====组装后的参数为"+common.toJson(datas))
	if (datas.length){
		common.location_to_srm_com($,datas)
	}

}
//公共方法运输点同步srm
//datas为组装拼接后的list
common.location_to_srm_com=function ($,datas) {
	var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
	var result=adapterProtocolService.outputs(null, "loc_adapter_to_srm", datas);
	var interfaceLogMap=common.hashMap()
	var jsonResult = JSON.parse(result);
	var return_result=jsonResult.data.result
	logmsg("======jsonResult为"+common.toJson(jsonResult))
	if(jsonResult.data.code=='S'){//调用成功
		interfaceLogMap.put("interface_status", "10");
	}else{
		var message=''
		return_result.forEach(function (re) {
			if (re.code!='S'){
				message+=(re.billNoOs+":"+re.message+";")
			}
		})
		//调用失败
		interfaceLogMap.put("error_message",message);
		interfaceLogMap.put("interface_status", "20");
	}
    //对成功的运输点打上标识
	var success_location_xids=common.arrayList()
	return_result.forEach(function (re) {
		if (re.code=='S'){
			success_location_xids.add(re.billNoOs)
		}
	})
	if (success_location_xids.length){
		logmsg("=======同步成功的运输点为"+common.toJson(success_location_xids))
		$.queryService.createUpdate("location").in("location_xid",success_location_xids).set("attribute18","1").update();
	}
	interfaceLogMap.put("interface_code", "loc_adapter_to_srm");
	interfaceLogMap.put("interface_name", "运输点同步SRM");
	interfaceLogMap.put("request_data", common.toJson(datas));
	interfaceLogMap.put("response_data", result);
	interfaceLogMap.put("interface_type", "HTTP");	//接口类型
	interfaceLogMap.put("external_system", "SRM");	//外部系统
	interfaceLogMap.put("interface_way", "发起");	//接口方式
	$.queryService.insert("interface_log", interfaceLogMap);
}

common.location_to_srm_old = function($,rows){
  var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
  var bodyMap = common.hashMap();
	var datas = common.arrayList();
	bodyMap.put("CONTEXT", datas);
	rows.forEach(function(row) {
		var data = common.hashMap();
		print("===="+row+"=====")
		data.put("LOCATION_DESC", row.header.address);
		data.put("ENABLED_FLAG", row.header.is_active);
		data.put("LOCATION_NAME", row.header.location_xid);
		data.put("LOCATION_TYPE", row.header.location_type);
		data.put("LOCATION_COUNTRY", row.header.country);
		data.put("LOCATION_CITY", row.header.city);
		datas.add(data);
	});
	// var content = common.toJson(bodyMap);
  logmsg("=loc_adapter_to_srm_old==========bodyMap==="+bodyMap);
  // print("=loc_adapter_to_srm_old==========content==="+content+"====");
	// var redata = common.hashMap();
	// redata.put("content", content);
	var old_result=adapterProtocolService.output(null, "loc_adapter_to_srm_old", bodyMap);
  var jsonOldResult = JSON.parse(old_result);
	// var return_result=jsonResult.data.result
	logmsg("======jsonOldResult"+common.toJson(jsonOldResult))
}
