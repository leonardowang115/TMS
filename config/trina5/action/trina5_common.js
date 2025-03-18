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
var HSSFWorkbook =Java.type("org.apache.poi.hssf.usermodel.HSSFWorkbook");
var HorizontalAlignment=Java.type("org.apache.poi.ss.usermodel.HorizontalAlignment");
var VerticalAlignment= Java.type("org.apache.poi.ss.usermodel.VerticalAlignment");
var BorderStyle = Java.type("org.apache.poi.ss.usermodel.BorderStyle");
var IndexedColors=Java.type("org.apache.poi.ss.usermodel.IndexedColors")
var FillPatternType=Java.type("org.apache.poi.ss.usermodel.FillPatternType")

//接口插入日志日志表公共方法
common.insertInterfaceLogCommon = function($,interfaceTableName,interfaceCode,interfaceName,jsonData,response,external_system){
  $.doInNewThreadWithoutResult(function() {
    var interfaceLogMap = common.hashMap();
    if(response.code == "200" || response.bizcode == 10000){//调用成功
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
      } else if (val === "") {
        return true
      }else {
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

//报关同步修改件毛体给关务、物流工作组发邮件
common.tmSendEmailToGuAndWorkGroup = function($,rows,aux,image_code,push_cms,interface_flag,error_message,para_title,remark,change_message){
    var logwireHost = common.get_preference($,'LogwireHost', '');
    // 1、构造excel数据
    var ob_id_str = '';
    for (var i = 0; i < rows.length; i++) {
        if (i == 0) {
            ob_id_str = "'" + rows[0].id + "'";
        }else {
            ob_id_str = ob_id_str + ",'" + rows[i].id + "'";
        }
    }

    var select_sql = "select ob.actual_sail_time,ob.terminal_customer,ob.opi_number,ob.booking_remark,ob.epc,ob.epo,ob.destination_port_free_date,ob.etd,ob.booking_no,ob.f_vsl_voy,ob.shipowner,ob.eta,ob.etd,ob.m_vsl_voy,ob.bl_no,ob.carrier,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.order_base_no as order_base_no,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term as inco_term,portofl.name as s_port,ob.f_eta as f_eta,ob.f_etd as f_etd,ob.f_atd as f_atd,portofd.name as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.order_base_line_no as order_base_line_no,obl.lot_no as lot_no,ob.ctr as ctr,obl.product_name as type,obl.power as power,obl.qty as qty,lsour.name as location_name,obl.dest_contact_name as dest_contact_name,obl.dest_contact_tel as dest_contact_tel,lsour.province as province_code,lsour.city as city,lsour.description as description,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_name as dest_location_name,ob.early_pickup_date as early_pickup_date from tri_tm_order_base ob left join tri_tm_order_base_line obl on obl.order_base_id = ob.id left join tri_md_location portofl on ob.port_of_source_location_id = portofl.id left join tri_md_location portofd on portofd.id = ob.port_of_dest_location_id left join tri_md_location lsour on obl.source_location_id = lsour.id where obl.scp_deleted!='Y' and ob.id in ("+ ob_id_str +")";
    logmsg("============select_sql=============" + select_sql)
    var data = $.queryService.jdbcTemplate.queryForList(select_sql);
    logmsg("============查到的结果为=============" + common.toJson(data))

    var region_group_list = new java.util.HashSet();
    var work_group_list = new java.util.HashSet();
    if (data.size() <= 0) {
        throw '未查到基础订单数据，请刷新后重试'
    }else {
        for (var i = 0; i < data.length; i++) {
            region_group_list.add(data[i].region);
            work_group_list.add(data[i].log_work_group);
        }
    }
    var serv_attribute4=null
    var carrier_email_list=$.queryService.select("md_contact_with_carrier").eq("party__name",data[0].carrier).findAll()
    if (carrier_email_list.length){
        carrier_email_list.forEach(function (carrier_email){
            serv_attribute4+=carrier_email.email+","
        })
    }
    //添加装箱人员 订舱人员展示
    var label_list =  $.queryService.select("tm_order_base_query").eq("order_base_no",rows[0].order_base_no).findAll()
    var zx_prople=label_list.length>0?(common.isNullOrEmpty(label_list[0].zx_user_label)?(common.isNullOrEmpty(label_list[0].zx_user)?"":label_list[0].zx_user):label_list[0].zx_user_label):""

    var bl_event_list=$.queryService.select("tm_bl_event").eq("order_base_id",rows[0].id).eq("bl_event_code","booking_commission").orderBy("insert_date", "DESC").findAll("insert_user")
    if(bl_event_list.length){
        label_list= $.queryService.select("choice").eq("category","user_id").eq("value",bl_event_list[0].insert_user).findAll("label")
        var dc_people=label_list.length>0?label_list[0].label:bl_event_list[0].insert_user
    }else{
        var dc_people=""
    }

    // 2、构造邮件
    // 2.1、标题
    var carrier =common.isNullOrEmpty(data[0].carrier)?"":data[0].carrier;
    var title=(push_cms=='0'?"预配及装箱信息反馈":"修改件毛体")+"("+ carrier + "/" + rows[0].inco_term +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+rows[0].port_of_source_location_name+"/"+rows[0].port_of_dest_location_name +"/"+rows[0].bl_no +")";
    if (!common.isNullOrEmpty(para_title)){
        title=para_title+"("+ carrier + "/" + rows[0].inco_term +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+rows[0].port_of_source_location_name+"/"+rows[0].port_of_dest_location_name +"/"+rows[0].bl_no +")";
    }
    if (logwireHost.indexOf('172')>=0) {
        title=(push_cms=='0'?"预配及装箱信息反馈":"修改件毛体")+"("+ carrier + "/" + rows[0].inco_term +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+rows[0].port_of_source_location_name+"/"+rows[0].port_of_dest_location_name +"/"+rows[0].bl_no +")(测试)";
        if (!common.isNullOrEmpty(para_title)){
            title=para_title+"("+ carrier + "/" + rows[0].inco_term +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+rows[0].port_of_source_location_name+"/"+rows[0].port_of_dest_location_name +"/"+rows[0].bl_no +")(测试)";
        }
    }
    // 2.2、正文
    var interface_message=interface_flag==true?"报关接口同步成功":"报关接口同步失败:"+error_message
    var booking_remark="订舱备注:"+(common.isNullOrEmpty(data[0].booking_remark)?"":data[0].booking_remark)
    var email_change_message="更新记录:"+(common.isNullOrEmpty(change_message)?"":change_message)
    logmsg("==========change_message为"+change_message)
    logmsg("==========email_change_message为"+email_change_message)
    var remarks="备注:"+(common.isNullOrEmpty(remark)?"":remark)
    if (push_cms=='0'){
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>装箱人员:"+zx_prople+"</h4><h4>订舱人员:"+dc_people+"</h4><h4>"+interface_message+"</h4><h4>"+booking_remark+"</h4><h4>"+remarks+"</h4><h4>预配及装箱信息反馈邮件提醒，具体信息如下：</h4>"
    }else{
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>装箱人员:"+zx_prople+"</h4><h4>订舱人员:"+dc_people+"</h4><h4>"+interface_message+"</h4><h4>"+booking_remark+"</h4><h4>"+remarks+"</h4><h4>修改件毛体邮件提醒，具体信息如下：</h4>"
    }
    if (!common.isNullOrEmpty(para_title)){
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>装箱人员:"+zx_prople+"</h4><h4>订舱人员:"+dc_people+"</h4><h4>"+interface_message+"</h4><h4>"+booking_remark+"</h4><h4>"+email_change_message+"</h4><h4>修改船期邮件提醒，具体信息如下：</h4>"
    }
    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>区域</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>OPI NO.</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>shipper</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>订舱号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>箱量</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>船名航次</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>ETD</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>ETA</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>起运港</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的港</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>船公司</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提货时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>实际开船时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船预计开船时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船预计到港时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船实际开船时间</th></tr>"
    for (var k = 0; k < data.length; k++) {
        data[k].pi_number = _isNullOrEmpty(data[k].pi_number) ? '' : data[k].pi_number;
        data[k].bl_no = _isNullOrEmpty(data[k].bl_no) ? '' : data[k].bl_no;
        data[k].booking_no = _isNullOrEmpty(data[k].booking_no) ? '' : data[k].booking_no;
        data[k].eta = _isNullOrEmpty(data[k].eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].etd = _isNullOrEmpty(data[k].etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].epo = _isNullOrEmpty(data[k].epo) ? '' : common.formatDateTime(common.parseDateTime(data[k].epo.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].epc = _isNullOrEmpty(data[k].epc) ? '' : common.formatDateTime(common.parseDateTime(data[k].epc.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].early_pickup_date = _isNullOrEmpty(data[k].early_pickup_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].early_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].require_etd = _isNullOrEmpty(data[k].require_etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].require_etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].require_eta = _isNullOrEmpty(data[k].require_eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].require_eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].event_date = common.formatDateTime(common.now().plusHours(8), 'yyyy-MM-dd')
        data[k].actual_sail_time = _isNullOrEmpty(data[k].actual_sail_time) ? '' : common.formatDateTime(common.parseDateTime(data[k].actual_sail_time.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].f_eta = _isNullOrEmpty(data[k].f_eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].f_eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].f_etd = _isNullOrEmpty(data[k].f_etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].f_etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].f_atd = _isNullOrEmpty(data[k].f_atd) ? '' : common.formatDateTime(common.parseDateTime(data[k].f_atd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')

    }
    content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].region +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].opi_number +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].new_ac_set +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].bl_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].booking_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].ctr +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].m_vsl_voy +"</td><td  style='border:0.5px solid #000000'>"+ data[0].etd  +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].eta +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].s_port +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].d_port +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].shipowner +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].early_pickup_date +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].actual_sail_time +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].f_etd +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].f_eta +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].f_atd +"</td></tr>";
    content = content + "</table>"
    content = content + "<h5>谢谢！</h5></body></html>"
    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    if (!_isNullOrEmpty(serv_attribute4)) {
        var servprov_email_list = serv_attribute4.split(',');
        for (var m = 0; m < servprov_email_list.length; m++) {
            logmsg("servprov_email_list[m]=========="+servprov_email_list[m]);
            if (common.checkSpecialStr(servprov_email_list[m].toString())) {
                throw '承运商['+ carrier +']维护的邮箱数据['+servprov_email_list[m]+']存在特殊字符，请重新维护'
            }
            if (!common.isNullOrEmpty(servprov_email_list[m])){
                logmsg("===要添加承运商邮箱为"+servprov_email_list[m])
                emailList.add(servprov_email_list[m])
            }
        }
        //emailList.addAll(servprov_email_list);
    }

    if (region_group_list.size() <= 0) {
        throw '未查询到所属区域，无法发送关务邮件，请检查基础订单区域数据是否完善'
    }else {
        logmsg("======region_group_list====" + region_group_list);
        var region_group_list1=common.arrayList()
        region_group_list.forEach(function (log_work_group) {
            region_group_list1.add(log_work_group)
        })
        var basemodel_list = $.queryService.select("md_base_data").eq("query_type","SALES_AREA_TO_CUS_EMAIL").in("sou1",region_group_list1).findAll();
        if (basemodel_list.size() <= 0) {
            throw '未查询到区域'+ region_group_list1 +'对应的关务邮箱，请先维护[SALES_AREA_TO_CUS_EMAIL]基础数据'
        }else {
            for (var k = 0; k < basemodel_list.length; k++) {
                emailList.add(basemodel_list[k].des);
            }
        }
    }
    if (work_group_list.size() <= 0){
        throw '未查询到物流工作组，无法发送物流工作组邮件，请检查基础订单物流工作组数据是否完善'
    }else {
        var work_group_list1=common.arrayList()
        work_group_list.forEach(function (log_work_group) {
            work_group_list1.add(log_work_group)
        })
        var work_group_emails = $.queryService.select("md_organization_with_user_query").in("working_group_sub_name",work_group_list1).findAll();
        if(work_group_emails.size()>0){
            work_group_emails.forEach(function (work_email){
                emailList.add(work_email.user__email);
            })
        }
    }
    logmsg("最后的emailList=========="+emailList);
    //获取附件
    var file_return2 = common.tm_construction_of_customs_attachments($,data,ob_id_str);
    var file_list=common.arrayList()
    var document = new Document(file_return2.filename,file_return2.outstream.toByteArray(), "application/vnd.ms-excel");
    var code1 = $.documentService.save(document)
    file_list.add(code1)
    var bytes=null
    var fileName=null
    if (!common.isNullOrEmpty(image_code)){
        // 获取 DocumentService 对象
        var documentService = $.documentService;
        // 获取 Docuemnt 对象，其中参数 code 为文件代码
        var doc = documentService.get(image_code);
        // 获取以二进制数组表示的文件内容
        bytes = doc.getBytes();
        fileName = doc.getFilename();
    }

    var fileName2 = (push_cms=='0'?"预配及装箱信息反馈":"修改件毛体")+"("+ carrier +").xls"
    if (!common.isNullOrEmpty(para_title)){
        fileName2 = para_title+"("+ carrier +").xls"
    }
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type",common.isNullOrEmpty(para_title)?(push_cms=='0'?"预配及装箱信息反馈":"修改件毛体"):para_title)
    email_log_map.put("email_from","mail.trinasolar.com")
    email_log_map.put("email_to",emailList)
    email_log_map.put("email_title",title)
    email_log_map.put("email_text",content)
    email_log_map.put("insert_user",$.userName)
    $.queryService.insert("tm_email_log",email_log_map);
    var email_list=common.arrayList()
    email_list.add('719603766@qq.com')
    messageEmailService.send(title, content, email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
}
// 校验是否存在特殊字符-不含有@和.号
common.checkSpecialStr = function(str){
    var p = new RegExp("[`~!#$^&*()=|{}':;',\\[\\]<>/?~！#￥……&*（）——|{}【】‘；：”“'。，、？]")
    if(p.test(str)){
        return true
    }else{
        return false
    }
}
common.getMonthToMon = function(getMonth){
    var mon = '';
    if (getMonth == 0 || getMonth == '0') {
        mon = '01';
    }else if (getMonth == 1 || getMonth == '1') {
        mon = '02';
    }else if (getMonth == 2 || getMonth == '2') {
        mon = '03';
    }else if (getMonth == 3 || getMonth == '3') {
        mon = '04';
    }else if (getMonth == 4 || getMonth == '4') {
        mon = '05';
    }else if (getMonth == 5 || getMonth == '5') {
        mon = '06';
    }else if (getMonth == 6 || getMonth == '6') {
        mon = '07';
    }else if (getMonth == 7 || getMonth == '7') {
        mon = '08';
    }else if (getMonth == 8 || getMonth == '8') {
        mon = '09';
    }else if (getMonth == 9 || getMonth == '9') {
        mon = '10';
    }else if (getMonth == 10 || getMonth == '10') {
        mon = '11';
    }else if (getMonth == 11 || getMonth == '11') {
        mon = '12';
    }else if (getMonth == 12 || getMonth == '12') {
        throw '时间错误'
    }else {
        throw '时间错误'
    }
    return mon
}
common.getDayToDayStr = function(getDayStr){
    var dayStr = '';
    if(getDayStr.length == 1){
        dayStr = '0' + getDayStr;
    }else{
        dayStr = getDayStr;
    }
    return dayStr;
}
/*修改件毛体带附件*/
common.tm_construction_of_customs_attachments = function($,data,ob_gid_str){
    // 1、构造填入数据

    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('订舱确认'); //创建sheet页
    sheet1.setColumnWidth(0, 18*256);  //列宽
    sheet1.setColumnWidth(1, 16*256);  //列宽
    sheet1.setColumnWidth(2, 16*256);  //列宽
    sheet1.setColumnWidth(3, 20*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(4, 20*256);  //列宽
    sheet1.setColumnWidth(5, 16*256);  //列宽
    sheet1.setColumnWidth(6, 16*256);  //列宽
    sheet1.setColumnWidth(7, 16*256);  //列宽
    sheet1.setColumnWidth(8, 16*256);  //列宽
    sheet1.setColumnWidth(9, 16*256);  //列宽
    sheet1.setColumnWidth(10, 16*256);  //列宽
    sheet1.setColumnWidth(11, 16*256);  //列宽
    sheet1.setColumnWidth(12, 16*256);  //列宽
    sheet1.setColumnWidth(13, 16*256);  //列宽
    sheet1.setColumnWidth(14, 16*256);  //列宽
    sheet1.setColumnWidth(15, 16*256);  //列宽
    sheet1.setColumnWidth(16, 16*256);  //列宽
    sheet1.setColumnWidth(17, 16*256);  //列宽
    sheet1.setColumnWidth(18, 16*256);  //列宽
    sheet1.setColumnWidth(19, 16*256);  //列宽
    sheet1.setColumnWidth(20, 16*256);  //列宽
    sheet1.setColumnWidth(21, 16*256);  //列宽
    sheet1.setColumnWidth(22, 16*256);  //列宽
    sheet1.setColumnWidth(23, 26*256);  //列宽
    sheet1.setColumnWidth(24, 16*256);  //列宽
    sheet1.setColumnWidth(25, 16*256);  //列宽
    sheet1.setColumnWidth(26, 16*256);  //列宽
    sheet1.setColumnWidth(27, 16*256);  //列宽
    sheet1.setColumnWidth(28, 16*256);  //列宽
    sheet1.setColumnWidth(29, 16*256);  //列宽
    sheet1.setColumnWidth(30, 12*256);  //列宽
    sheet1.setColumnWidth(31, 16*256);  //列宽
    sheet1.setColumnWidth(32, 16*256);  //列宽
    sheet1.setColumnWidth(33, 46*256);  //列宽
    sheet1.setColumnWidth(34, 16*256);  //列宽
    sheet1.setColumnWidth(35, 16*256);  //列宽
    sheet1.setColumnWidth(36, 16*256);  //列宽
    sheet1.setColumnWidth(37, 16*256);  //列宽
    sheet1.setColumnWidth(38, 16*256);  //列宽
    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据订单类型
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["基础订单号","销售区域","销售类型","客户名称","OPI NO","物流工作组","贸易条款","起运港","目的港","订舱确认时间","船公司","船名船次","驳船船名船次","提单号","订舱号","预计开船时间","目的港免箱期","预计装箱时间","预计到港时间","预计开港日期","预计截港日期","备注","委托货代","明细行号","LotNo","CTR","Type","Power","Qty","托数","片源","发货省份","发货城市","发货详细地址","发货联系人","发货联系人电话","账套","终端客户","GPI"];
    var value_title_list = ["order_base_no","region","channel","customer","opi_number","log_work_group","inco_term","s_port","d_port","event_date","shipowner","m_vsl_voy","f_vsl_voy","bl_no","booking_no","etd","destination_port_free_date","early_pickup_date","eta","epo","epc","booking_remark","carrier","order_base_line_no","lot_no","ctr","type","power","qty","pallets","pcs_source","province_code","city","description","dest_contact_name","dest_contact_tel","new_ac_set","terminal_customer","pi_number"];
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
        var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
        if(cell0Value_count>22){
            row0_cell.setCellStyle(cell0Style2);
        }else {
            row0_cell.setCellStyle(cell0Style1);
        }
        row0_cell.setCellValue(cell0Value);
        cell0Value_count++;
    })
    // b、数据行
    var rowNum = 1;
    var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
    for (var i = 0; i < data.length; i++) {
        // 创建数据行对象
        var rown = sheet1.createRow(rowNum);
        // 根据顺序设置style及填写数据
        for (var k = 0; k < value_title_list.length; k++) {
            var rown_cellk = rown.createCell(k);
            rown_cellk.setCellStyle(cellStyle);
            logmsg("=======value_title_list[k]========" + value_title_list[k])
            logmsg("==========data[i]=========" + data[i])
            logmsg("==========data[i].get(value_title_list[k])=======" + data[i].get(value_title_list[k]))
            var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
            logmsg("==========value=========" + value)
            rown_cellk.setCellValue(value);
        }
        rowNum++;
    }
    // 返回文件信息
    var outstream = new ByteArrayOutputStream();
    workbook.write(outstream);
    workbook.close();
    var file_return = common.hashMap();
    file_return.put("filename","123.xls");
    file_return.put("outstream",outstream);
    return file_return;
}
function createCellStyleFun(workbook,is_bold,backgroundColor,fontColor,frame_left,frame_top,frame_right,frame_bottom,fontName,fontHeight) {
    var style = workbook.createCellStyle();

    style.setAlignment(HorizontalAlignment.CENTER); //水平居中
    style.setVerticalAlignment(VerticalAlignment.CENTER); //垂直居中
    style.setWrapText(true);//设置自动换行

    if (frame_top) {
        style.setBorderTop(BorderStyle.THIN);// 上边框
        // style.setBorderTop(BorderStyle.BORDER_THIN);// 上边框
    }
    if (frame_right) {
        style.setBorderRight(BorderStyle.THIN);// 右边框
    }
    if (frame_bottom) {
        style.setBorderBottom(BorderStyle.THIN);// 下边框
    }
    if (frame_left) {
        style.setBorderLeft(BorderStyle.THIN);// 左边框
    }

    if (backgroundColor == 'grey_25_percent') {
        //设置背景颜色
        style.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if(backgroundColor == 'yellow'){
        style.setFillForegroundColor(IndexedColors.YELLOW.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if (backgroundColor == 'pale_blue') {
        style.setFillForegroundColor(IndexedColors.PALE_BLUE.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if (backgroundColor == 'light_turquoise') {
        style.setFillForegroundColor(IndexedColors.LIGHT_TURQUOISE.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if (backgroundColor == 'light_orange') {
        style.setFillForegroundColor(IndexedColors.LIGHT_ORANGE.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if (backgroundColor == 'tan') {
        style.setFillForegroundColor(IndexedColors.TAN.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }

    var font = workbook.createFont();  //创建字体
    if (is_bold) {  //是否加粗字体
        // font.setBoldweight(HSSFFont.BOLDWEIGHT_BOLD);
        font.setBold(true);
    }
    //默认字体为宋体
    font.setFontName(fontName);
    //设置字体大小
    font.setFontHeight(fontHeight);  //20=1
    // //设置字体颜色
    // font.setColor(IndexedColors.BLUE_GREY.getIndex());
    // //设置字体斜体
    // font.setItalic(true);
    // //设置字体下划线
    // font.setUnderline(Font.U_SINGLE);
    // //设置字体上标下标
    // font.setTypeOffset(Font.SS_SUPER);
    // //设置字体删除线
    // font.setStrikeout(true);
    style.setFont(font);

    return style;
}
common.sync_other_all_lane_shipment_info=function ($,shipment_no,update_map){
    var other_shipment_id_list=common.arrayList()
    var order_release_id_list = $.queryService.select("tm_shipment").eq("shipment_no",shipment_no).findAll("order_release_id")
    if (order_release_id_list.size()>0){
        var or_id=order_release_id_list[0].order_release_id
        if(!common.isNullOrEmpty(or_id)){
            var shipment_list= $.queryService.select("tm_shipment").eq("order_release_id",or_id).ne("shipment_no",shipment_no).findAll("id")
            if(shipment_list.size()>0){
                shipment_list.forEach((function (sp){
                    other_shipment_id_list.add(sp.id)
                }))
            }
        }
    }
    if(other_shipment_id_list.length){
        var update = $.queryService.createUpdate("tm_shipment").in("id",other_shipment_id_list)
        for (var k in update_map) {
            if (k!="current_node"){
                update.set(k,update_map.get(k))
            }
        }
        update.update();
    }
}
common.getNewDayToDayStr = function(date){
    var dayStr = '';
    return date.getFullYear() + '-' +common.getMonthToMon(date.getMonth())+ '-' +common.getDayToDayStr((date.getDate()).toString()) + ' ' +common.getDayToDayStr((date.getHours()).toString()) + ':' +common.getDayToDayStr((date.getMinutes()).toString()) + ':' +common.getDayToDayStr((date.getSeconds()).toString());;
}
// eta修改超过三天预警邮件
common.tmOverseaEtaChangeEmail = function($,data){
    // 1、构造填入数据

    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('sheet1'); //创建sheet页
    sheet1.setColumnWidth(0, 12*256);  //列宽
    sheet1.setColumnWidth(1, 12*256);  //列宽
    sheet1.setColumnWidth(2, 12*256);  //列宽
    sheet1.setColumnWidth(3, 12*256);  //列宽
    sheet1.setColumnWidth(4, 12*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(5, 12*256);  //列宽
    sheet1.setColumnWidth(6, 16*256);  //列宽
    sheet1.setColumnWidth(7, 16*256);  //列宽
    sheet1.setColumnWidth(8, 16*256);  //列宽
    sheet1.setColumnWidth(9, 18*256);  //列宽

    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["基础订单号","OPI NO.","委托货代","提单号","船公司","船名船次","预计开船时间","实际开船时间","原预计到港时间","当前预计到港时间","项目名称","起运港","目的港"];
    var value_title_list = ["order_base_no","opi_number","carrier","bl_no","shipowner","m_vsl_voy","etd","atd","origin_eta","eta","customer","portofl","portofd"];
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
        var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
        if(cell0Value_count>7){
            row0_cell.setCellStyle(cell0Style2);
        }else {
            row0_cell.setCellStyle(cell0Style1);
        }
        row0_cell.setCellValue(cell0Value);
        cell0Value_count++;
    })
    // b、数据行
    var rowNum = 1;
    var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
    for (var i = 0; i < data.length; i++) {
        // 创建数据行对象
        var rown = sheet1.createRow(rowNum);
        // 根据顺序设置style及填写数据
        for (var k = 0; k < value_title_list.length; k++) {
            var rown_cellk = rown.createCell(k);
            rown_cellk.setCellStyle(cellStyle);
            logmsg("=======value_title_list[k]========" + value_title_list[k])
            logmsg("==========data[i]=========" + data[i])
            logmsg("==========data[i].get(value_title_list[k])=======" + data[i].get(value_title_list[k]))
            var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
            logmsg("==========value=========" + value)
            // 230524 gaoyang 增加客户、起运港、目的港
            if (value_title_list[k] == 'customer' && value == '') {
                value = _isNullOrEmpty(data[i].get("terminal_customer")) ? '' : data[i].get("terminal_customer").toString();
            }else if (value_title_list[k] == 'portofl' || value_title_list[k] == 'portofd') {
                value = value.toString().replace('TRINA.','');
            }
            rown_cellk.setCellValue(value);
        }
        rowNum++;
    }

    // 返回文件信息
    var outstream = new ByteArrayOutputStream();
    workbook.write(outstream);
    workbook.close();
    var file_return = common.hashMap();
    file_return.put("filename","123.xls");
    file_return.put("outstream",outstream);
    return file_return;
}