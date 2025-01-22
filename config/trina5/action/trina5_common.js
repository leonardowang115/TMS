function logmsg(msg) {
  common.getLogger("**********trina5_common.js**********").info(msg);
}
var Collections = Java.type("java.util.Collections");
//根据图片url获取文件流
var ApplicationException = Java.type("logwire.core.exceptions.ApplicationException");
var Document = Java.type("logwire.web.service.document.Document");
var HttpURLConnection = Java.type("java.net.HttpURLConnection");
var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");

var InputStream = Java.type("java.io.InputStream");
var Url = Java.type("java.net.URL");

//接口插入日志日志表公共方法
common.insertInterfaceLogCommon = function($,interfaceTableName,interfaceCode,interfaceName,jsonData,response,external_system){
  $.doInNewThreadWithoutResult(function() {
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
  })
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

//根据运单号计算结算单费用
common.tm_calculate_settlement_total_cost =function ($,shipment_no_list) {
    var returnMap = common.hashMap();
    for (var k = 0; k < shipment_no_list.length; k++) {
        var shipment_no = shipment_no_list[k];
        var total_amount = 0;
        var total_basic_expenses = 0;
        var exchange_rate_map = common.hashMap();
        var tm_settlement = $.queryService.select("tm_settlement").eq("shipment_no",shipment_no).find();
        if (_isNullOrEmpty(tm_settlement)) {
            //throw '根据运单号['+ shipment_no +']查询不到运单信息，请刷新后重试'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_expense_entry.shipment_no_no_data", [shipment_no], "默认内容");
        }else {
            var currency = tm_settlement.currency;
            if (_isNullOrEmpty(currency)) {
                //throw '根据运单号['+ shipment_no +']查询不到币种信息，请联系管理员处理'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_expense_entry.shipment_no_no_currency", [shipment_no], "默认内容");
            }else {
                var costDatasSql = "select sum(cost) as cost_sum,currency,cost_classification from tri_tm_settlement_cost where shipment_no = '"+ shipment_no +"' group by currency,cost_classification";
                var costDatas = $.queryService.jdbcTemplate.queryForList(costDatasSql);
                for (var i = 0; i < costDatas.length; i++) {
                    if (costDatas[i].currency == tm_settlement.currency) {
                        exchange_rate_map.put(tm_settlement.currency,1);
                        total_amount = total_amount + parseFloat(costDatas[i].cost_sum);
                        if (costDatas[i].cost_classification == 'basic') {
                            total_basic_expenses = total_basic_expenses + parseFloat(costDatas[i].cost_sum);
                        }
                    }else {
                        if (!exchange_rate_map.get(costDatas[i].currency)) {
                            //查询正向汇率
                            var v_exchange_rate_p_sql = "SELECT EXCHANGE_RATE FROM (SELECT T.CURRENCY_EXCHANGE_RATE_ID, T.EFFECTIVE_DATE, T.EXCHANGE_RATE FROM TRI_TM_CURRENCY_EXCHANGE_RATE T WHERE TO_CURRENCY_GID = '"+ currency +"' AND FROM_CURRENCY_GID = '"+ costDatas[i].currency +"' AND EXCHANGE_RATE_GID = 'TRINA_DEFAULT' AND";
                            if (!_isNullOrEmpty(tm_settlement.early_pickup_date)) {
                                v_exchange_rate_p_sql = v_exchange_rate_p_sql + " to_date('"+ tm_settlement.early_pickup_date.toString().split('.')[0].replace('T','').replace('+08:00','') +"','yyyy-mm-dd hh24:mi:ss')";
                            }else {
                                v_exchange_rate_p_sql = v_exchange_rate_p_sql + " sysdate";
                            }
                            v_exchange_rate_p_sql = v_exchange_rate_p_sql + " >= EFFECTIVE_DATE ORDER BY EFFECTIVE_DATE DESC) WHERE ROWNUM = 1"
                            logmsg("=========v_exchange_rate_p_sql==========" + v_exchange_rate_p_sql)
                            var v_exchange_rate_p_list = $.queryService.jdbcTemplate.queryForList(v_exchange_rate_p_sql);
                            logmsg("=========v_exchange_rate_p_list==========" + v_exchange_rate_p_list)
                            if (v_exchange_rate_p_list.length > 0) {
                                exchange_rate_map.put(costDatas[i].currency,v_exchange_rate_p_list[0].EXCHANGE_RATE);
                            }else {
                                //throw '根据运单['+ shipment_no +']的币种['+ currency +']查询不到明细币种['+ costDatas[i].currency +']的汇率，请联系管理员处理'
                                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_expense_entry.according_to_currency_no_line_currency_rate", [shipment_no,currency,costDatas[i].currency], "默认内容");
                            }
                        }
                        var exchange_rate = exchange_rate_map.get(costDatas[i].currency);
                        total_amount = total_amount + parseFloat(costDatas[i].cost_sum*exchange_rate);
                        if (costDatas[i].cost_classification == 'basic') {
                            total_basic_expenses = total_basic_expenses + parseFloat(costDatas[i].cost_sum*exchange_rate);
                        }
                    }
                }
            }
        }
        var map = common.hashMap();
        map.put("exchange_rate_map",exchange_rate_map);
        map.put("total_amount",total_amount);
        map.put("total_basic_expenses",total_basic_expenses);
        returnMap.put(shipment_no,map);
    }
    return returnMap;
}
// 判断一个对象是否为 null（如果是字符串的话，还判断其是否为空白字符串）
var _isNullOrEmpty = function(obj) {
    if (typeof(obj) == "undefined") {
        return true
    }
    else if (obj == null) {
        return true
    }
    else {
        if (obj instanceof String && obj.trim().length() == 0) {
            return true
        }
        else {
            return false
        }
    }
}

common.response2Map = function(result){
    var data = result.toString().replaceAll("\"", "");
    var reg = /^\{/gi;
    var reg2 = /\}$/gi;
    data = data.toString().replace(reg, "");
    data = data.toString().replace(reg2, "");
    var map =common.hashMap();
    var arr = data.split(",");

    for(var i=0;i<arr.length;i++){
        var tmp = arr[i].split(":");

        map.put(tmp[0],tmp[1]);
    }
    return map
}

//发货通知判断省份城市正确性
common.checkCity=function($,province,city){
  if (common.isNullOrEmpty(city)) {
    throw '城市不能为空'
  }else {
    var checkCityList = $.queryService.select("md_division_query").eq("division_type","city").eq("name",city).findAll();
    if (checkCityList == null || checkCityList.size() <= 0) {
      throw '城市['+ city +']不在行政区-城市基础数据中，请检查是否填写有误'
    }else {
      if (!common.isNullOrEmpty(province)) {
        var checkProvinceList = $.queryService.select("md_division_query").eq("division_type","province").eq("name",province).findAll();
        if (checkProvinceList == null || checkProvinceList.size() <= 0) {
          throw '省份['+ province +']不在行政区-省州郡基础数据中，请检查是否填写有误'
        }else {
          if (province != checkCityList[0].province) {
            throw '省份['+ province +']，和行政区-城市基础数据中维护的城市['+ city +']对应省州郡['+ checkCityList[0].province +']不一致，请检查是否填写有误'
          }
        }
      }
    }
    return checkCityList[0];
  }
}

//发货通知判断省份正确性
common.checkProvince=function($,province){
  if (common.isNullOrEmpty(province)) {
    throw '省份不能为空'
  }else {
    var checkProvinceList = $.queryService.select("md_division_query").eq("division_type","province").eq("name",province).findAll();
    if (checkProvinceList == null || checkProvinceList.size() <= 0) {
      throw '省份['+ province +']不在行政区-省州郡基础数据中，请检查是否填写有误'
    }
    return checkProvinceList[0];
  }
}


//时间戳转日期字符串
common.TimeStampToDataStr = function(time1) {
	var date = new Date(parseInt(time1)); //时间戳为10位需*1000，时间戳为13位的话不需乘1000
	var Y = (parseInt(date.getYear()) + parseInt(1900)) + '-';
	var M = (date.getMonth() + 1 < 10 ? '0' + (date.getMonth() + 1) : date.getMonth() + 1) + '-';
	var D = (date.getDate() < 10 ? '0' + (date.getDate()) : date.getDate()) + ' ';
	var h = (date.getHours() < 10 ? '0' + (date.getHours()) : date.getHours()) + ':';
	var m = (date.getMinutes() < 10 ? '0' + (date.getMinutes()) : date.getMinutes()) + ':';
	var s = (date.getSeconds() < 10 ? '0' + (date.getSeconds()) : date.getSeconds());
	var result = Y + M + D + h + m + s;
	return result;
}


/**
 * 通用方法-反转数组
 * @param {*} arrayList 原数组
 * @author joey.shen 20230310
 */
common.tmArrayListReverse = function(arrayList){
    Collections.reverse(arrayList);
}

//根据文件链接下载文件并返回文件code
common.downloadFileByUrlCommon = function($,urlpath) {
  if (common.isNullOrEmpty(urlpath)) {
    throw '文件URL不能为空'
  }
  // 1、接收到图片url
  logmsg("============urlpath===" + urlpath);
  var UUID = Java.type("java.util.UUID");
  //图片流数组
  var bytes = common.arrayList();
  var names = common.arrayList();
  // 2、构造文件信息
  var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
  var filenamelist = common.arrayList();
  filenamelist = urlpath.split("/");
  logmsg("=========filenamelist=========" + filenamelist)
  var filename = filenamelist[filenamelist.length - 1];
  logmsg("=========filename=========" + filename)
  var ft = filename.split(".")[filename.split(".").length-1];
  var url_code = fileid+"."+ft;
  var external_code = fileid+"."+ft;
  var filename_code = filename + "=" + url_code;
  logmsg("=========code=========" + url_code)
  logmsg("=========filename_code=========" + filename_code)
  // 3、根据文件url获取文件流
  var urlpath2 = '';
  for (var i = 0; i < filenamelist.length; i++) {
    if (i == filenamelist.length-1) {
      urlpath2 = urlpath2 + encodeURIComponent(filenamelist[i]);
    }else {
      urlpath2 = urlpath2 + filenamelist[i] + '/';
    }
  }
  logmsg("=========urlpath2=========" + urlpath2)
  var conn = common.getStreamByUrlPath(urlpath2);
  // logmsg("=========conn=====22====" + conn)
  var inStream = conn.getInputStream();
  // logmsg("=========inStream=========" + inStream)
  var count = conn.getContentLength();
  // logmsg("=========count=========" + count)
  var contentType = conn.getContentType();
  logmsg("=========contentType=========" + contentType)

  var ByteArrayType = Java.type("byte[]");
  var byte = new ByteArrayType(1024);
  var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");
  var out = new ByteArrayOutputStream(1024);
  var size = 0;
  //读文本到最后一行为-1时，退出
  while ((size = inStream.read(byte)) != -1) {
    out.write(byte, 0, size);
  }
  var map =common.hashMap();
  map.put("code",url_code);
  map.put("data",out.toByteArray());
  $.queryService.insert("document_storage",map);
  logmsg("=========map========" + map)
  var document1 =common.hashMap();
  document1.put("code",url_code);
  document1.put("external_code",external_code);
  document1.put("filename",filename);
  document1.put("mime",contentType);
  document1.put("size",out.toByteArray().length);
  $.queryService.insert("document",document1);
  logmsg("=========document1========" + document1);
  return filename_code;
}

common.getStreamByUrlPath = function(urlpath){
  var url = new Url(urlpath);
  logmsg("=========url========")
  //打开url链接
  var conn = url.openConnection();
  logmsg("=========conn========")
  conn.setDoOutput(true);
  conn.setDoInput(true);
  conn.setConnectTimeout(80000);
  conn.setReadTimeout(80000);
  conn.setUseCaches(false);
  conn.connect();
  //输入流
  // var inStream = conn.getInputStream();
  // var count = conn.getContentLength();
  // var contentType = conn.getContentType();
  //返回
  logmsg("=========return========")
  return conn;
}
//from sam
common.createDataset = function() {
    //构建java对象
    var ObjectArray = Java.type('java.lang.Object[]');
    //声明将一个结果集放入容器,arguments.length未容器长度
    var data = new ObjectArray(arguments.length)
    for (var i = 0; i < arguments.length; i++) {
        data[i] = arguments[i]
    }
    return data
}