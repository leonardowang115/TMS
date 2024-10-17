function logmsg(msg) {
    common.getLogger("**********sfapi.js**********").info(msg);
}

//TMS-SF-POD-TASK
tasks.podData_to_sf_task = function($, taskContext, args) {
  var list = common.arrayList();
  var interface_log_map = common.hashMap();
  try {
    var datas = common.get_podData_to_sf($, list);

    if (!_isNullOrEmpty(datas)) {
      var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
      var result_json=adapterProtocolService.outputs(null,"podData_to_sf",datas);
      var json = common.build_podData_to_sf_jsonObject($,datas)
      logmsg("============result_json===" + result_json);
      logmsg("=============json=======" + json);

      var result = JSON.parse(result_json)
      var bizcode = result.code;
      var bizmsg = result.message;
      logmsg("============result===" + result);
      logmsg("=============bizcode=======" + bizcode);
      logmsg("============bizmsg===" + bizmsg);
      if(bizcode==200 || bizcode=='200'){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常

        // 处理成功数据，更新状态
        // 1、成功状态
        var success_list = JSON.parse(bizmsg).success;
        var fail_list = JSON.parse(bizmsg).failed;
        logmsg("============success_list===" + success_list);
        var pod_list = common.arrayList();
        if (fail_list.length <= 0) {
          for (var i = 0; i < datas.length; i++) {
            pod_list.add(datas[i].pod_no);
          }
        }else {
          for (var i = 0; i < success_list.length; i++) {
            pod_list.add(success_list[i].podNo);
          }
        }
        if (pod_list.length > 0) {
          $.queryService.createUpdate("lw_pod").in("pod_no",pod_list).set("sf_status","已提交").update();
        }
        // 2、失败状态
        for (var i = 0; i < fail_list.length; i++) {
          $.queryService.createUpdate("lw_pod").in("pod_no",fail_list[i].podNo).set("sf_status","推送失败").set("sf_return",fail_list[i].message).update();
        }
      }else{
        //调用失败
        interface_log_map.put("error_message",bizmsg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
      }
      interface_log_map.put("interface_code","tmspodtosf");	//接口代码
      interface_log_map.put("interface_name","POD传SF接口");	//接口描述
      interface_log_map.put("interface_type","HTTP");	//接口类型
      interface_log_map.put("external_system","SF");	//外部系统
      interface_log_map.put("interface_way","发起");	//接口方式
      interface_log_map.put("request_data",json);	//请求报文
      interface_log_map.put("response_data",result_json);	//响应报文
      $.queryService.insert("interface_log",interface_log_map);
    }else {
      interface_log_map.put("error_message","无请求数据");	//异常信息
      interface_log_map.put("interface_status","10");	//接口状态-异常
      interface_log_map.put("interface_code","tmspodtosf");	//接口代码
      interface_log_map.put("interface_name","POD传SF接口");	//接口描述
      interface_log_map.put("interface_type","HTTP");	//接口类型
      interface_log_map.put("external_system","SF");	//外部系统
      interface_log_map.put("interface_way","发起");	//接口方式
      interface_log_map.put("request_data","");	//请求报文
      interface_log_map.put("response_data","");	//响应报文
      $.queryService.insert("interface_log",interface_log_map);
    }
  } catch (e) {
    interface_log_map.put("error_message",e);	//异常信息
    interface_log_map.put("interface_status","20");	//接口状态-异常
    interface_log_map.put("interface_code","tmspodtosf");	//接口代码
    interface_log_map.put("interface_name","POD传SF接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","SF");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data","调用失败");	//请求报文
    interface_log_map.put("response_data","");	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
  }
}

 //TMS-SF-POD-SELECT
common.get_podData_to_sf = function($, list) {
   logmsg("======get_podData_to_sf====开始==");
   var datas = common.arrayList();

  //  var inland_pod_sql = "SELECT pod_no,"
  //             +"to_char(image_path) image_path,"
  //             +"pi_no"  //签收日期
  //      +" FROM (select TLP.POD_NO as pod_no,"
  //       +" iess.ATTRIBUTE12 as image_path,"
  //       +" bs.attribute2 as pi_no"
  //  +" from tri_lw_pod tlp"
  //  +" left join ie_shipmentstatus iess"
  //    +" on iess.attribute13 = tlp.pod_no"
  //  +" left join shipment bs"
  //    +" on bs.shipment_gid = tlp.shipment_gid"
  // +" WHERE iess.STATUS_CODE_GID IN ('TRINA.POD_APP', 'TRINA.POD_MANUAL')"
  // +" and iess.ATTRIBUTE12 IS NOT NULL"
  // +" and tlp.sf_status in ('未提交','推送失败')"
  // +" and bs.attribute2 is not null"
  // +" and bs.attribute2 like 'A%'"
  // +" and bs.ATTRIBUTE17 = 'RMA'"
  // +" order by iess.insert_date) where rownum <= 200";
   var inland_pod_sql = "SELECT * from blPodToSFView";
   var inland_pod = $.queryService.jdbcTemplate.queryForList(inland_pod_sql);
   logmsg("=============inland_pod_sql============" + inland_pod_sql);
   logmsg("=============inland_pod============" + inland_pod);
   logmsg("=============inland_pod.length============" + inland_pod.length);
   inland_pod = splitImagePathForSf(inland_pod);

   datas.addAll(inland_pod);
   logmsg("======get_podData_to_sf======" + datas.length);
   if(datas!=null && datas.size()>0){
       return datas
   }else{
       return null
   }
}

//TMS-SF-POD-NEW-BUILD
common.build_podData_to_sf_jsonObject = function($,datas){
  logmsg("=======build_podData_to_sf_jsonObject====开始===" + datas)
  logmsg("=======build_podData_to_sf_jsonObject====datas.length===" + datas.length);
  var json_data = common.arrayList();
  datas.forEach(function (data) {
    var image_path = (_isNullOrEmpty(data.image_path) ? '' : data.image_path.toString())
    var c_map = common.hashMap(
      "podNo",data.pod_no,
      "fileName",image_path,
      "piNo",data.pi_no
    )
    json_data.add(c_map)
  })
  var json = common.toJson(json_data)
  logmsg("====json=======" + json)
  return json;
}

function splitImagePathForSf(list) {
  for (var i = 0; i < list.length; i++) {
    var image_path = list[i].image_path;
    var files = image_path.split('|');
    var files_str = '';
    for (var j = 0; j < files.length; j++) {
      var spilt_list = files[j].split('=');
      if (j == 0) {
        files_str = ((spilt_list.length > 1) ? files[j].split('=')[1] : files[j]);
      }else {
        files_str = files_str + '|' + ((spilt_list.length > 1) ? files[j].split('=')[1] : files[j]);
      }
    }
    list[i].image_path = files_str;
  }
  logmsg("====list=======" + list)
  return list;
}

// 手动发送失败数据重推SF
actions.sendPodToSf = function($,namespace, request, response) {
  logmsg("========sendPodToSf========start=======")
  var rows = request.body.selectedRows;
  var interface_log_map = common.hashMap();
  logmsg("==========rows==========" + rows);
  try {
    if (rows.length > 0) {
      var pod_no_str = '';
      for (var i = 0; i < rows.length; i++) {
        if (i == 0) {
          pod_no_str = "'" + rows[i].pod_no + "'";
        }else {
          pod_no_str = pod_no_str + ",'" + rows[i].pod_no + "'";
        }
      }
      var datas = common.arrayList();

      var inland_pod_sql = "SELECT pod_no,"
                 +"to_char(image_path) image_path,"
                 +"pi_no"  //签收日期
          +" FROM (select TLP.POD_NO as pod_no,"
           +" iess.ATTRIBUTE12 as image_path,"
           +" bs.attribute2 as pi_no"
      +" from tri_lw_pod tlp"
      +" left join ie_shipmentstatus iess"
        +" on iess.attribute13 = tlp.pod_no"
      +" left join shipment bs"
        +" on bs.shipment_gid = tlp.shipment_gid"
      +" WHERE iess.STATUS_CODE_GID IN ('TRINA.POD_APP', 'TRINA.POD_MANUAL')"
      +" and iess.ATTRIBUTE12 IS NOT NULL"
      +" and tlp.sf_status in ('未提交','推送失败')"
      +" and bs.attribute2 is not null"
      +" and bs.attribute2 like 'A%'"
      +" and bs.ATTRIBUTE17 = 'RMA'"
      +" and TLP.POD_NO in ("+pod_no_str+")"
      +" order by iess.insert_date desc) where rownum <= 200";
      var inland_pod = $.queryService.jdbcTemplate.queryForList(inland_pod_sql);
      logmsg("=============inland_pod_sql============" + inland_pod_sql);
      logmsg("=============inland_pod============" + inland_pod);
      logmsg("=============inland_pod.length============" + inland_pod.length);
      inland_pod = splitImagePathForSf(inland_pod);
      datas.addAll(inland_pod)

      if (datas.length > 0) {
        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
        var result_json=adapterProtocolService.outputs(null,"podData_to_sf",datas);
        var json = common.build_podData_to_sf_jsonObject($,datas)
        logmsg("============result_json===" + result_json);
        logmsg("=============json=======" + json);

        var result = JSON.parse(result_json)
        var bizcode = result.code;
        var bizmsg = result.message;
        logmsg("============result===" + result);
        logmsg("=============bizcode=======" + bizcode);
        logmsg("============bizmsg===" + bizmsg);
        if(bizcode==200 || bizcode=='200'){
          //调用成功
          interface_log_map.put("interface_status","10");	//接口状态-正常

          // 处理成功数据，更新状态
          // 1、成功状态
          var success_list = JSON.parse(bizmsg).success;
          var fail_list = JSON.parse(bizmsg).failed;
          logmsg("============success_list===" + success_list);
          var pod_list = common.arrayList();
          if (fail_list.length <= 0) {
            for (var i = 0; i < datas.length; i++) {
              pod_list.add(datas[i].pod_no);
            }
          }else {
            for (var i = 0; i < success_list.length; i++) {
              pod_list.add(success_list[i].podNo);
            }
          }
          if (pod_list.length > 0) {
            $.queryService.createUpdate("lw_pod").in("pod_no",pod_list).set("sf_status","已提交").update();
          }
          // 2、失败状态
          logmsg("============fail_list===" + fail_list);
          for (var i = 0; i < fail_list.length; i++) {
            $.queryService.createUpdate("lw_pod").in("pod_no",fail_list[i].podNo).set("sf_status","推送失败").set("sf_return",fail_list[i].message).update();
          }
        }else{
          //调用失败
          interface_log_map.put("error_message",bizmsg);	//异常信息
          interface_log_map.put("interface_status","20");	//接口状态-异常
        }
        interface_log_map.put("interface_code","tmspodtosf");	//接口代码
        interface_log_map.put("interface_name","POD传SF接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","SF");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data",json);	//请求报文
        interface_log_map.put("response_data",result_json);	//响应报文
        $.queryService.insert("interface_log",interface_log_map);
      }else {
        interface_log_map.put("error_message","无请求数据");	//异常信息
        interface_log_map.put("interface_status","10");	//接口状态-异常
        interface_log_map.put("interface_code","tmspodtosf");	//接口代码
        interface_log_map.put("interface_name","POD传SF接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","SF");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data","");	//请求报文
        interface_log_map.put("response_data","");	//响应报文
        $.queryService.insert("interface_log",interface_log_map);
      }
    }else {
      interface_log_map.put("error_message","无请求数据");	//异常信息
      interface_log_map.put("interface_status","10");	//接口状态-异常
      interface_log_map.put("interface_code","tmspodtosf");	//接口代码
      interface_log_map.put("interface_name","POD传SF接口");	//接口描述
      interface_log_map.put("interface_type","HTTP");	//接口类型
      interface_log_map.put("external_system","SF");	//外部系统
      interface_log_map.put("interface_way","发起");	//接口方式
      interface_log_map.put("request_data","");	//请求报文
      interface_log_map.put("response_data","");	//响应报文
      $.queryService.insert("interface_log",interface_log_map);
    }
  } catch (e) {
    interface_log_map.put("error_message",e);	//异常信息
    interface_log_map.put("interface_status","20");	//接口状态-异常
    interface_log_map.put("interface_code","tmspodtosf");	//接口代码
    interface_log_map.put("interface_name","POD传SF接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","SF");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data","调用失败");	//请求报文
    interface_log_map.put("response_data","");	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
  }
  response.code = 'none';
  response.message = '推送成功，请在日志中查看推送结果';
}
