function logmsg(msg) {
    common.getLogger("tm_adapter_log_line_event.js").info(msg);
}

//接口日志
eventHandlers.tmAdapterLogLineInsertAfter = function ($, event) {
    logmsg("===================tmAdapterLogLineInsertAfter=============start==========")
    var data = event.data.data;
    logmsg("data==========="+common.toJson(data))

    var logId = data.log;
    if (!common.isNullOrEmpty(logId)) {
      var adapterLog = $.queryService.select("adapter_log").eq("id", logId).find();
      if (!common.isNullOrEmpty(adapterLog)) {
        if (adapterLog.code == 'wmstotmsapi' && adapterLog.status != 'SUCCESS') {
          //WMS出库接口存入自定义日志
          var interfaceLogMap = common.hashMap();
          if(adapterLog.status == "SUCCESS"){//调用成功
              interfaceLogMap.put("interface_status", "10");
          }else{
              //调用失败
              interfaceLogMap.put("error_message", data.error_remark);
              interfaceLogMap.put("interface_status", "20");
          }
          interfaceLogMap.put("interface_code", "wmstotmsapi");
          interfaceLogMap.put("interface_name", "wms组件出库接口");
          interfaceLogMap.put("request_data", data.request_data);
          interfaceLogMap.put("response_data",common.toJson(data.response_data));
          interfaceLogMap.put("interface_type", "HTTP");	//接口类型
          interfaceLogMap.put("external_system", "WMS");	//外部系统
          interfaceLogMap.put("interface_way", "接收");	//接口方式

          $.queryService.insert("tm_wms_interface_log", interfaceLogMap);
        }else if (adapterLog.code == 'order_release' && adapterLog.status != 'SUCCESS') {
          //HIH欧洲订单发放
          var interfaceLogMap = common.hashMap();
          if(adapterLog.status == "SUCCESS"){//调用成功
              interfaceLogMap.put("interface_status", "10");
          }else{
              //调用失败
              interfaceLogMap.put("error_message", data.error_remark);
              interfaceLogMap.put("interface_status", "20");
          }
          interfaceLogMap.put("interface_code", "order_release_hih");
          interfaceLogMap.put("interface_name", "欧洲订单发放-HIH");
          interfaceLogMap.put("request_data", data.request_data);
          interfaceLogMap.put("response_data",common.toJson(data.response_data));
          interfaceLogMap.put("interface_type", "HTTP");	//接口类型
          interfaceLogMap.put("external_system", "HIH");	//外部系统
          interfaceLogMap.put("interface_way", "接收");	//接口方式

          $.queryService.insert("tm_interface_log", interfaceLogMap);
        }
      }
    }

   logmsg("===================tmAdapterLogLineInsertAfter==============end===========")
}

//接口日志
eventHandlers.tmAdapterProtocolLogInsertAfter = function ($, event) {
    logmsg("===================tmAdapterProtocolLogInsertAfter=============start==========")
    var data = event.data.data;
    logmsg("data==========="+common.toJson(data))

    if (data.status == 'Y' && data.protocol == 'wmstotmsapi') {
      //WMS出库接口存入自定义日志
      var interfaceLogMap = common.hashMap();
      interfaceLogMap.put("interface_status", "10");
      interfaceLogMap.put("interface_code", "wmstotmsapi");
      interfaceLogMap.put("interface_name", "wms组件出库接口");
      interfaceLogMap.put("request_data", data.request_data);
      interfaceLogMap.put("response_data",common.toJson(data.response_data));
      interfaceLogMap.put("interface_type", "HTTP");	//接口类型
      interfaceLogMap.put("external_system", "WMS");	//外部系统
      interfaceLogMap.put("interface_way", "接收");	//接口方式

      $.queryService.insert("tm_wms_interface_log", interfaceLogMap);
    }else if (data.status == 'Y' && data.protocol == 'order_release') {
      //HIH欧洲订单发放
      var interfaceLogMap = common.hashMap();
      interfaceLogMap.put("interface_status", "10");
      interfaceLogMap.put("interface_code", "order_release_hih");
      interfaceLogMap.put("interface_name", "欧洲订单发放-HIH");
      interfaceLogMap.put("request_data", data.request_data);
      interfaceLogMap.put("response_data",common.toJson(data.response_data));
      interfaceLogMap.put("interface_type", "HTTP");	//接口类型
      interfaceLogMap.put("external_system", "HIH");	//外部系统
      interfaceLogMap.put("interface_way", "接收");	//接口方式

      $.queryService.insert("tm_interface_log", interfaceLogMap);
    }

   logmsg("===================tmAdapterProtocolLogInsertAfter==============end===========")
}
