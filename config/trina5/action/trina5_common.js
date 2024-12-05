function logmsg(msg) {
  common.getLogger("**********trina5_common.js**********").info(msg);
}

//接口插入日志日志表公共方法
common.insertInterfaceLogCommon = function($,interfaceTableName,interfaceCode,interfaceName,jsonData,response,external_system){
    var interfaceLogMap = common.hashMap();
    if(response.code == "200"){//调用成功
        interfaceLogMap.put("interface_status", "10");
    }else{
        //调用失败
        interfaceLogMap.put("error_message", response.message);
        interfaceLogMap.put("interface_status", "20");
    }
    interfaceLogMap.put("interface_code", interfaceCode);
    interfaceLogMap.put("interface_name", interfaceName);
    interfaceLogMap.put("request_data", jsonData);
    interfaceLogMap.put("response_data",common.toJson(response));
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", external_system);	//外部系统
    interfaceLogMap.put("interface_way", "接收");	//接口方式

    $.queryService.insert(interfaceTableName, interfaceLogMap);
}

//为空判断公共方法:判断一个对象是否为 null(如果是字符串的话,还判断其是否为空白字符串）
common.isNullOrEmptyNew = function (val) {
    if (typeof(val) == "undefined") {
        return true
      } else if (val == null) {
        return true
      } else {
        if (val instanceof String && val.trim().length() == 0) {
          return true
        } else {
            return false
        }
      }
}

//判断数字是否未填
common.scpStrIsNullOrEmpty = function(str) {
  if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
    return true;
  }else {
    return false;
  }
}
// 获取时间字符串年月日时分秒
common.getDateStr = function(dateStr){
    return dateStr.toString().replace('T',' ').split('+')[0].split('.')[0];
}


//====base64解密=====
common.base64String = function(body) {
  var JSONObject = Java.type("com.alibaba.fastjson.JSON");
  var json = JSONObject.parse(body);
  var MD5Utils = Java.type("tools.MD5Utils");
  for (var o in json) {
      json[o] = MD5Utils.decoder(json[o]);
  }
  return json.toString();
}

//左补0方法
common.PrefixInteger = function(num, length) {
    return (Array(length).join('0') + num).slice(-length);
}


//日志公共方法
common.getLogger = function (name) {
  return Java.type('org.slf4j.LoggerFactory').getLogger(name)
}
// 获取成本中心属性、费用类型、会计科目+ERP类型
common.tm_get_cost_attribute = function($){
    var map = common.hashMap();
    var cost_center_attribute_map = common.hashMap();  //成本中心属性
    var cost_attribute_map = common.hashMap(); //费用类型
    var erp_type_map = common.hashMap();  //会计科目+ERP类型
    var cost_center_attribute_list = $.queryService.select("md_base_data").isNull("is_active").eq("query_type","COST_CENTER_TO_CC_TYPE").eq("execute_bu","TBU").findAll();
    var cost_attribute_list = $.queryService.select("md_base_data").isNull("is_active").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("execute_bu","TBU").findAll();
    var erp_type_base_list = $.queryService.select("md_base_data").isNull("is_active").eq("query_type","COST_TYPE_TO_ERP_TYPE").eq("execute_bu","TBU").findAll();
    for (var i = 0; i < cost_center_attribute_list.length; i++) {
        cost_center_attribute_map.put(cost_center_attribute_list[i].sou1,cost_center_attribute_list[i].des);
    }
    for (var i = 0; i < cost_attribute_list.length; i++) {
        cost_attribute_map.put(cost_attribute_list[i].sou1,cost_attribute_list[i]);
    }
    for (var i = 0; i < erp_type_base_list.length; i++) {
        erp_type_map.put(erp_type_base_list[i].sou1+erp_type_base_list[i].sou2,erp_type_base_list[i].sou3+'||'+erp_type_base_list[i].des);
    }

    map.put("cost_center_attribute_map",cost_center_attribute_map);
    map.put("cost_attribute_map",cost_attribute_map);
    map.put("erp_type_map",erp_type_map);
    return map;
}
// 根据费用类型+成本中心属性，获取会计科目和ERP类型
common.tm_get_cost_erp_type = function(rate_item,cost_center_attribute,cost_attribute_basemodel_map,currency){
    var cost_center_attribute_map = cost_attribute_basemodel_map.cost_center_attribute_map;  //成本中心属性
    var cost_attribute_map = cost_attribute_basemodel_map.cost_attribute_map; //费用类型
    var erp_type_map = cost_attribute_basemodel_map.erp_type_map;  //会计科目+ERP类型

    var cost_attribute =  cost_attribute_map.get(rate_item).des;  //费用类型属性
    var tax_rate =  cost_attribute_map.get(rate_item).sou3;  //税率
    tax_rate = _isNullOrEmpty(tax_rate) ? '0' : tax_rate;  //税率
    if (currency == 'CNY' || currency == 'RMB') {
        tax_rate = '0'
    }
    var aaa = erp_type_map.get(cost_attribute+cost_center_attribute);
    var accounting_subject = (_isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[0]);  //会计科目
    var erp_cost_type = (_isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[1]);  //erp费用类型

    var map = common.hashMap();
    map.put("accounting_subject",accounting_subject);
    map.put("erp_cost_type",erp_cost_type);
    map.put("tax_rate",tax_rate);
    return map;
}