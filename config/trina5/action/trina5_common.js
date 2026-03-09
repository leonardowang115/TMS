function logmsg(msg) {
  common.getLogger("**********trina5_common.js**********").info(msg);
}
var Collections = Java.type("java.util.Collections");
var Collectors = Java.type("java.util.stream.Collectors");
var CellType = Java.type("org.apache.poi.ss.usermodel.CellType");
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

var HSSFPalette=Java.type("org.apache.poi.hssf.usermodel.HSSFPalette");
var HSSFColor =Java.type("org.apache.poi.hssf.util.HSSFColor");
var Integer = Java.type("java.lang.Integer");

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
    var cost_attribute_list = $.queryService.select("md_base_data").isNull("is_active").eq("query_type","COST_TYPE").eq("execute_bu","TBU").findAll();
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
    tax_rate = common.isNullOrEmpty(tax_rate) ? '0' : tax_rate;  //税率
    if (currency == 'CNY' || currency == 'RMB') {
        tax_rate = '0'
    }
    var aaa = erp_type_map.get(cost_attribute+cost_center_attribute);
    var accounting_subject = (common.isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[0]);  //会计科目
    var erp_cost_type = (common.isNullOrEmpty(aaa) ? null : aaa.toString().split('||')[1]);  //erp费用类型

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
        if (common.isNullOrEmpty(tm_settlement)) {
            //throw '根据运单号['+ shipment_no +']查询不到运单信息，请刷新后重试'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_expense_entry.shipment_no_no_data", [shipment_no], "默认内容");
        }else {
            var currency = tm_settlement.currency;
            if (common.isNullOrEmpty(currency)) {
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
                            if (!common.isNullOrEmpty(tm_settlement.early_pickup_date)) {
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
  if (filename.indexOf('=') >= 0) {
    var filenamelist2 = filename.split("=");
    filename = filenamelist2[filenamelist2.length - 1];
  }
  logmsg("=========filename=====2====" + filename)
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
  logmsg("=========urlpath2=====1====" + urlpath2)
  urlpath2 = urlpath2.toString().replaceAll('%3F', '?').replaceAll('%3D', '=');
  logmsg("=========urlpath2=====2====" + urlpath2)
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
common.tmSendEmailToGuAndWorkGroup = function($,rows,success_gd_no_list,para_title,change_message,remark,queryService){
    if(!common.isNullOrEmpty(queryService)){
        //queryService不为空
        var logwireHost = queryService.select("preference").eq("key", "LogwireHost").find().value; // 查询数据
    }else{
        logwireHost = common.get_preference($,'LogwireHost', '');
    }
    // 1、构造excel数据
    var ob_id_str = '';
    for (var i = 0; i < rows.length; i++) {
        if (i == 0) {
            ob_id_str = "'" + rows[0].id + "'";
        }else {
            ob_id_str = ob_id_str + ",'" + rows[i].id + "'";
        }
    }
    var gd_no_str = '';
    for (var ii = 0; ii < success_gd_no_list.length; ii++) {
        if (ii == 0) {
            gd_no_str = "'" + success_gd_no_list[0] + "'";
        }else {
            gd_no_str = gd_no_str + ",'" + success_gd_no_list[ii] + "'";
        }
    }
    var select_sql = "select ob.bl_type,obl.id,obl.reservoir_area,ob.booking_file,ob.refer_email,obl.cell_supplier,obl.quantity,ob.actual_sail_time,ob.terminal_customer,ob.opi_number,ob.booking_remark,ob.epc,ob.epo,ob.destination_port_free_date,ob.etd,ob.booking_no,ob.f_vsl_voy,ob.shipowner,ob.eta,ob.etd,ob.m_vsl_voy,ob.bl_no,ob.carrier,ob.carrier_id,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.order_base_no as order_base_no,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,obl.gpi_no as pi_number,ob.log_work_group as log_work_group,ob.inco_term as inco_term,portofl.name as s_port,ob.f_eta as f_eta,ob.f_etd as f_etd,ob.f_atd as f_atd,portofd.name as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.order_base_line_no as order_base_line_no,obl.lot_no as lot_no,ob.ctr as ctr,obl.product_name as type,obl.power as power,obl.qty as qty,lsour.name as location_name,obl.dest_contact_name as dest_contact_name,obl.dest_contact_tel as dest_contact_tel,lsour.province as province_code,lsour.city as city,lsour.description as description,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_name as dest_location_name,ob.early_pickup_date as early_pickup_date,obl.gd_no,obl.net_weight,obl.volume from tri_tm_order_base ob left join tri_tm_order_base_line obl on obl.order_base_id = ob.id left join tri_md_location portofl on ob.port_of_source_location_id = portofl.id left join tri_md_location portofd on portofd.id = ob.port_of_dest_location_id left join tri_md_location lsour on obl.source_location_id = lsour.id where obl.scp_deleted!='Y' and obl.gd_no in ("+gd_no_str+")  and ob.id in ("+ ob_id_str +")";
    logmsg("============select_sql=============" + select_sql)
    var data=common.arrayList()
    if(!common.isNullOrEmpty(queryService)){
        data = queryService.jdbcTemplate.queryForList(select_sql);
    }else{
        data = $.queryService.jdbcTemplate.queryForList(select_sql);
    }
    logmsg("============查到的结果为=============" + common.toJson(data))

    var region_group_list = new java.util.HashSet();
    var work_group_list = new java.util.HashSet();
    var refer_email_list = new java.util.HashSet();
    var image_code_list = new java.util.HashSet();
    var obl_id_list=common.arrayList()
    if (data.size() <= 0) {
        throw '未查到基础订单数据，请刷新后重试'
    }else {
        for (var i = 0; i < data.length; i++) {
            obl_id_list.add(data[i].id)
            region_group_list.add(data[i].region);
            work_group_list.add(data[i].log_work_group);
            refer_email_list.add(data[i].refer_email);
            if(!common.isNullOrEmpty(data[i].booking_file)){
                var file_list= data[i].booking_file.split('|');
                for (var mk = 0; mk < file_list.length; mk++) {
                    image_code_list.add(file_list[mk].substring(file_list[mk].lastIndexOf("=")+1,file_list[mk].length))
                }
            }
        }
    }
    var obl_spl_map=common.hashMap()
    if(obl_id_list.size()>0){
        if(!common.isNullOrEmpty(queryService)){
            var spl_line_list=queryService.select("tm_shipment_line_query").in("order_base_line_id",obl_id_list).eq("sp__shipment_type","2").findAll()
        }else{
            var spl_line_list=$.queryService.select("tm_shipment_line_query").in("order_base_line_id",obl_id_list).eq("sp__shipment_type","2").findAll()
        }
        logmsg("===查到的运单明细列表为"+common.toJson(spl_line_list))
        spl_line_list.forEach(function (spl){
            obl_spl_map.put(spl.order_base_line_id.toString(),spl.shipment_no)
        })
    }
    var serv_attribute4=""
    if(!common.isNullOrEmpty(queryService)){
        var carrier_email_list=queryService.select("md_contact_with_carrier").eq("party__id",data[0].carrier_id).ne("data_source","ERP").findAll()
    }else{
        var carrier_email_list=$.queryService.select("md_contact_with_carrier").eq("party__id",data[0].carrier_id).ne("data_source","ERP").findAll()
    }
    if (carrier_email_list.length){
        carrier_email_list.forEach(function (carrier_email){
            serv_attribute4+=carrier_email.email+","
        })
    }
    //添加装箱人员 订舱人员展示
    if(!common.isNullOrEmpty(queryService)){
        var label_list =  queryService.select("tm_order_base_query").eq("order_base_no",rows[0].order_base_no).findAll()
    }else{
        var label_list =  $.queryService.select("tm_order_base_query").eq("order_base_no",rows[0].order_base_no).findAll()
    }
    var zx_prople=label_list.length>0?(common.isNullOrEmpty(label_list[0].zx_user_label)?(common.isNullOrEmpty(label_list[0].zx_user)?"":label_list[0].zx_user):label_list[0].zx_user_label):""
    if(label_list.length>0 && !common.isNullOrEmpty(label_list[0].zx_user)){
        if(!common.isNullOrEmpty(queryService)){
            var common_name_list= queryService.select("user").eq("user_gid",label_list[0].zx_user).findAll("common_name")
        }else{
            var common_name_list= $.queryService.select("user").eq("user_gid",label_list[0].zx_user).findAll("common_name")
        }
       if(common_name_list.size()>0){
           zx_prople=common_name_list[0].common_name
       }
    }
    if(!common.isNullOrEmpty(queryService)){
        var bl_event_list=queryService.select("tm_bl_event").eq("order_base_id",rows[0].id).eq("bl_event_code","booking_commission").orderBy("insert_date", "DESC").findAll("insert_user")
    }else{
        var bl_event_list=$.queryService.select("tm_bl_event").eq("order_base_id",rows[0].id).eq("bl_event_code","booking_commission").orderBy("insert_date", "DESC").findAll("insert_user")
    }
    if(bl_event_list.length){
        if(!common.isNullOrEmpty(queryService)){
            label_list= queryService.select("user").eq("user_gid",bl_event_list[0].insert_user).findAll("common_name")
        }else{
            label_list= $.queryService.select("user").eq("user_gid",bl_event_list[0].insert_user).findAll("common_name")
        }
        var dc_people=label_list.length>0?label_list[0].common_name:bl_event_list[0].insert_user
    }else{
        var dc_people=""
    }

    // 2、构造邮件
    // 2.1、标题
    var carrier =common.isNullOrEmpty(data[0].carrier)?"":data[0].carrier;
    var title=(rows[0].push_cms=='0'?"预配及装箱信息反馈":"修改件毛体")+"("+ carrier + "/" + rows[0].inco_term +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+ rows[0].release_batch+"/"+rows[0].port_of_source_location_name+"/"+rows[0].port_of_dest_location_name +"/"+rows[0].bl_no +")";
    if (!common.isNullOrEmpty(para_title)){
        title=para_title+"("+ carrier + "/" + rows[0].inco_term +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+rows[0].port_of_source_location_name+"/"+rows[0].port_of_dest_location_name +"/"+rows[0].bl_no +")";
    }
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
        title=(rows[0].push_cms=='0'?"预配及装箱信息反馈":"修改件毛体")+"("+ carrier + "/" + rows[0].inco_term +  "/" + rows[0].opi_number + "/" + rows[0].customer+ "/" + rows[0].release_batch+"/"+rows[0].port_of_source_location_name+"/"+rows[0].port_of_dest_location_name +"/"+rows[0].bl_no +")(测试)";
        if (!common.isNullOrEmpty(para_title)){
            title=para_title+"("+ carrier + "/" + rows[0].inco_term +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+rows[0].port_of_source_location_name+"/"+rows[0].port_of_dest_location_name +"/"+rows[0].bl_no +")(测试)";
        }
    }
    // 2.2、正文
    var interface_message="报关接口同步成功"
    var booking_remark="订舱备注:"+(common.isNullOrEmpty(data[0].booking_remark)?"":data[0].booking_remark)
    var email_change_message="更新记录:"+(common.isNullOrEmpty(change_message)?"":change_message)
    logmsg("==========change_message为"+change_message)
    logmsg("==========email_change_message为"+email_change_message)
    var remarks="备注:"+(common.isNullOrEmpty(remark)?"":remark)
    if (rows[0].push_cms=='0'){
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>装箱人员:"+zx_prople+"</h4><h4>订舱人员:"+dc_people+"</h4><h4>"+interface_message+"</h4><h4>"+booking_remark+"</h4><h4>"+remarks+"</h4><h4>预配及装箱信息反馈邮件提醒，具体信息如下：</h4>"
    }else{
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>装箱人员:"+zx_prople+"</h4><h4>订舱人员:"+dc_people+"</h4><h4>"+interface_message+"</h4><h4>"+booking_remark+"</h4><h4>"+remarks+"</h4><h4>修改件毛体邮件提醒，具体信息如下：</h4>"
    }
    if (!common.isNullOrEmpty(para_title)){
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>装箱人员:"+zx_prople+"</h4><h4>订舱人员:"+dc_people+"</h4><h4>"+interface_message+"</h4><h4>"+booking_remark+"</h4><h4>"+email_change_message+"</h4><h4>修改船期邮件提醒，具体信息如下：</h4>"
    }
    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='4' style='border-collapse:collapse; table-layout: auto; width: 100%;'>" +
        // 表头添加 padding，保持原字段名不变
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>关单号</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>区域</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>OPI NO.</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>shipper</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>提单号</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>订舱号</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>箱量</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>船名航次</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>ETD</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>ETA</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>起运港</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>目的港</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>船公司</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>提货时间</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>实际开船时间</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>驳船预计开船时间</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>驳船预计到港时间</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>驳船实际开船时间</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>提单类型</th></tr>";

    var content_gd_no = common.isNullOrEmpty(gd_no_str) ? '' : gd_no_str.replaceAll("'","");
    content_gd_no+="&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"
    data[0].bl_no+="&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"
    data[0].booking_no+="&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;"
    for (var k = 0; k < data.length; k++) {
        // 数据处理部分保持不变（字段未做任何修改）
        data[k].pi_number = common.isNullOrEmpty(data[k].pi_number) ? '' : data[k].pi_number;
        data[k].gd_no = common.isNullOrEmpty(data[k].gd_no) ? '' : data[k].gd_no;
        data[k].cell_supplier = common.isNullOrEmpty(data[k].cell_supplier) ? '' : data[k].cell_supplier;
        data[k].bl_no = common.isNullOrEmpty(data[k].bl_no) ? '' : data[k].bl_no;
        data[k].booking_no = common.isNullOrEmpty(data[k].booking_no) ? '' : data[k].booking_no;
        data[k].shipment_no = common.isNullOrEmpty(obl_spl_map.get(data[k].id.toString())) ? '' : obl_spl_map.get(data[k].id.toString());
        data[k].eta = common.isNullOrEmpty(data[k].eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
        data[k].etd = common.isNullOrEmpty(data[k].etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
        data[k].epo = common.isNullOrEmpty(data[k].epo) ? '' : common.formatDateTime(common.parseDateTime(data[k].epo.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
        data[k].epc = common.isNullOrEmpty(data[k].epc) ? '' : common.formatDateTime(common.parseDateTime(data[k].epc.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
        data[k].early_pickup_date = common.isNullOrEmpty(data[k].early_pickup_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].early_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
        data[k].require_etd = common.isNullOrEmpty(data[k].require_etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].require_etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
        data[k].require_eta = common.isNullOrEmpty(data[k].require_eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].require_eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
        data[k].event_date = common.formatDateTime(common.now().plusHours(8), 'yyyy-MM-dd');
        data[k].actual_sail_time = common.isNullOrEmpty(data[k].actual_sail_time) ? '' : common.formatDateTime(common.parseDateTime(data[k].actual_sail_time.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
        data[k].f_eta = common.isNullOrEmpty(data[k].f_eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].f_eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
        data[k].f_etd = common.isNullOrEmpty(data[k].f_etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].f_etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
        data[k].f_atd = common.isNullOrEmpty(data[k].f_atd) ? '' : common.formatDateTime(common.parseDateTime(data[k].f_atd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd');
    }

// 内容单元格添加 padding，字段绑定与原代码完全一致
    content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ content_gd_no +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].region +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].opi_number +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].new_ac_set +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].bl_no +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].booking_no +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].ctr +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].m_vsl_voy +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].etd  +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].eta +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].s_port +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].d_port +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].shipowner +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].early_pickup_date +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].actual_sail_time +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].f_etd +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].f_eta +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].f_atd +"</td>" +
        "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[0].bl_type +"</td></tr>";
    content = content + "</table>"
    content = content + "<h5>谢谢！</h5></body></html>";
    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    if (!common.isNullOrEmpty(serv_attribute4)) {
        var servprov_email_list = serv_attribute4.split(',');
        for (var m = 0; m < servprov_email_list.length; m++) {
            logmsg("servprov_email_list[m]=========="+servprov_email_list[m]);
            if (common.checkSpecialStr(servprov_email_list[m].toString())) {
                throw '承运商['+ carrier +']维护的邮箱数据['+servprov_email_list[m]+']存在特殊字符，请重新维护'
            }
            if (!common.isNullOrEmpty(servprov_email_list[m]) && servprov_email_list[m]!='null'){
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
        if(!common.isNullOrEmpty(queryService)){
            var basemodel_list = queryService.select("md_base_data").eq("query_type","SALES_AREA_TO_CUS_EMAIL").in("sou1",region_group_list1).findAll();
        }else{
            var basemodel_list = $.queryService.select("md_base_data").eq("query_type","SALES_AREA_TO_CUS_EMAIL").in("sou1",region_group_list1).findAll();
        }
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
        if(!common.isNullOrEmpty(queryService)){
            var work_group_emails = queryService.select("md_organization_with_user_query").isNull("user__expiration_time").in("working_group_sub_name",work_group_list1).findAll();
        }else{
            var work_group_emails = $.queryService.select("md_organization_with_user_query").isNull("user__expiration_time").in("working_group_sub_name",work_group_list1).findAll();
        }
        if(work_group_emails.size()>0){
            work_group_emails.forEach(function (work_email){
                emailList.add(work_email.user__email);
            })
        }
    }
    //指代邮箱也要发送邮件
    /*if(refer_email_list.size()>0){
        var p = new RegExp("[\u4e00-\u9fa5]")
        refer_email_list.forEach(function (refer_email) {
            if (!common.isNullOrEmpty(refer_email)) {
                var emailSplitList = refer_email.toString().split(',');
                for (var nnn = 0; nnn < emailSplitList.length; nnn++) {
                    if(p.test(emailSplitList[nnn])){
                        throw "指代邮箱"+emailSplitList[nnn]+"邮箱格式不正确,请重新维护"
                    }else{
                        emailList.add(emailSplitList[nnn])
                    }
                }
            }
        })

    }*/
    logmsg("最后的emailList=========="+emailList);
    var emailFinalList = common.getFinalEmailList(emailList);
    //获取附件
    var file_name=rows[0].push_cms=='0'?"预配及装箱信息反馈("+rows[0].bl_no+").xls":null
    var file_return2 = common.tm_construction_of_customs_attachments(data,file_name);
    var file_list=common.arrayList()
    var document = new Document(file_return2.filename,file_return2.outstream.toByteArray(), "application/vnd.ms-excel");
    var DocumentService = Java.type('logwire.web.service.document.DocumentService')
    var applicationContext = Java.type("logwire.core.support.ApplicationContextHelper").getApplicationContext();
    var documentservice =  applicationContext.getBean(DocumentService.class);
    if(!common.isNullOrEmpty(queryService)){
        var code1 = documentservice.save(document)
    }else{
        var code1 = $.documentService.save(document)
    }
    file_list.add(code1)
    if(image_code_list.size()>0){
        image_code_list.forEach(function (image_code){
            if(!common.isNullOrEmpty(image_code)){
                file_list.add(image_code)
            }
        })
    }


    var fileName2 = (rows[0].push_cms=='0'?"预配及装箱信息反馈":"修改件毛体")+"("+ carrier +").xls"
    if (!common.isNullOrEmpty(para_title)){
        fileName2 = para_title+"("+ carrier +").xls"
    }
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type",common.isNullOrEmpty(para_title)?(rows[0].push_cms=='0'?"预配及装箱信息反馈":"修改件毛体"):para_title)
    email_log_map.put("email_from","mail.trinasolar.com")
    email_log_map.put("email_to",emailFinalList)
    email_log_map.put("email_title",title)
    email_log_map.put("email_text",content)
    if(!common.isNullOrEmpty(queryService)){
        email_log_map.put("insert_user",'DEFAULT.EDI')
        queryService.insert("tm_email_log",email_log_map);
    }else{
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("tm_email_log",email_log_map);
    }
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0  || common.isNullOrEmpty(logwireHost)) {
        //测试环境
        var email_list=common.arrayList()
        email_list.add('dade.dong@greaconsulting.com')
        email_list.add('719603766@qq.com')
        email_list.add('zhaoxin.bian@trinasolar.com')
        messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }else{
        //生产
        messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }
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
/*报关同步接口带附件*/
common.tm_construction_of_customs_attachments = function(data,file_name){
    // 1、构造填入数据

    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('订舱确认'); //创建sheet页
    sheet1.setColumnWidth(0, 18*256);  //列宽
    sheet1.setColumnWidth(1, 32*256);  //列宽
    sheet1.setColumnWidth(2, 16*256);  //列宽
    sheet1.setColumnWidth(3, 16*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(4, 16*256);  //列宽
    sheet1.setColumnWidth(5, 16*256);  //列宽
    sheet1.setColumnWidth(6, 16*256);  //列宽
    sheet1.setColumnWidth(7, 16*256);  //列宽
    sheet1.setColumnWidth(8, 16*256);  //列宽
    sheet1.setColumnWidth(9, 16*256);  //列宽
    sheet1.setColumnWidth(10, 32*256);  //列宽
    sheet1.setColumnWidth(11, 18*256);  //列宽

    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据订单类型
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["LotNo","GPI","Type","Power","Qty","关单号","毛重","体积","件数","电池供应商","库区","运单号"];
    var value_title_list = ["lot_no","pi_number","type","power","qty","gd_no","net_weight","volume","quantity","cell_supplier","reservoir_area","shipment_no"];
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
        var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
        row0_cell.setCellStyle(cell0Style2);
        row0_cell.setCellValue(cell0Value);
        cell0Value_count++;
    })
    // b、数据行
    var rowNum = 1;
    for (var i = 0; i < data.length; i++) {
        // 创建数据行对象
        var rown = sheet1.createRow(rowNum);
        var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
        // 根据顺序设置style及填写数据
        for (var k = 0; k < value_title_list.length; k++) {
            var rown_cellk = rown.createCell(k);
            if( k==6 || k==7){
                var dataFormat = workbook.createDataFormat();
                cellStyle.setDataFormat(dataFormat.getFormat("0.00"));
            }else{
                cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
            }
            rown_cellk.setCellStyle(cellStyle);
            logmsg("=======value_title_list[k]========" + value_title_list[k])
            logmsg("==========data[i]=========" + data[i])
            logmsg("==========data[i].get(value_title_list[k])=======" + data[i].get(value_title_list[k]))
            var value = common.isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
            logmsg("==========value=========" + value)
            if(k==6 || k==7){
                rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
            }else if(k==3 || k==4 || k==8){
                rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseInt(value));
            }else{
                rown_cellk.setCellValue(value);
            }
        }
        rowNum++;
    }
    // 返回文件信息
    var outstream = new ByteArrayOutputStream();
    workbook.write(outstream);
    workbook.close();
    var file_return = common.hashMap();
    file_return.put("filename",common.isNullOrEmpty(file_name)?"件毛体附件.xls":file_name);
    file_return.put("outstream",outstream);
    return file_return;
}
function createCellStyleFun(workbook,is_bold,backgroundColor,fontColor,frame_left,frame_top,frame_right,frame_bottom,fontName,fontHeight,position,WrapText) {
    var style = workbook.createCellStyle();
    if(common.isNullOrEmpty(position)){
        style.setAlignment(HorizontalAlignment.CENTER); //水平居中
    }else{
        if(position=='left'){
            style.setAlignment(HorizontalAlignment.LEFT); //左对齐
        }
    }
    style.setVerticalAlignment(VerticalAlignment.CENTER); //垂直居中
    if(common.isNullOrEmpty(WrapText)){
        style.setWrapText(true);//设置自动换行
    }else{
        style.setWrapText(false);//设置自动换行
    }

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
    }else if (backgroundColor == 'red') {
        style.setFillForegroundColor(IndexedColors.RED.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if(backgroundColor == 'smiliar_red_yellow'){
        style.setFillForegroundColor(IndexedColors.WHITE.getIndex());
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
common.sync_other_all_lane_shipment_info=function ($,shipment_no,update_map,ship_event_code){
    var other_shipment_id_list=common.arrayList()
    var order_release_id_list = $.queryService.select("tm_shipment").eq("shipment_no",shipment_no).findAll("order_release_id")
    if (order_release_id_list.size()>0){
        var or_id=order_release_id_list[0].order_release_id
        if(!common.isNullOrEmpty(or_id)){
            // ========== 第一个查询：基础条件查询shipment id ==========
            var queryShipSql = "SELECT id FROM tri_tm_shipment WHERE order_release_id = '"+or_id+"' AND shipment_no != '"+shipment_no+"'";
            logmsg("============查询shipment_id的SQL++++++"+queryShipSql);
            var shipment_list = $.jdbcTemplate.queryForList(queryShipSql);

            if(ship_event_code=='truck_vehicle_dispatching' || ship_event_code=='empty_equipment_dispatched'){
                //派车和已提空箱已出库的不能再修改
                // ========== 第二个查询：追加is_outgoing=0条件 ==========
                var queryShipSql2 = "SELECT id FROM tri_tm_shipment WHERE is_outgoing = '0' AND order_release_id = '"+or_id+"' AND shipment_no != '"+shipment_no+"'";
                logmsg("============查询shipment_id(带is_outgoing)的SQL++++++"+queryShipSql2);
                shipment_list= $.jdbcTemplate.queryForList(queryShipSql2);
            }

            if(shipment_list.size()>0){
                shipment_list.forEach((function (sp){
                    other_shipment_id_list.add(sp.id)
                }))
            }
        }
    }
    if(other_shipment_id_list.length){
        var update = $.queryService.createUpdate("tm_shipment").in("id",other_shipment_id_list)
        var update2 = $.queryService.createUpdate("tm_shipment").in("id",other_shipment_id_list).ne("shipment_type","2")
        if(ship_event_code=='truck_entry' || ship_event_code=='customs_clearance' || ship_event_code=='out_gate' || ship_event_code=='empty_committed'){
            if(ship_event_code=='truck_entry'){
                for (var k in update_map) {
                    if (k!="current_node"){
                        update.set(k,update_map.get(k))
                    }else{
                        update.ne("shipment_type","4").set(k,update_map.get(k))
                    }
                }
            }else{
                for (var k in update_map) {
                    update2.set(k,update_map.get(k))
                }
                update2.update()
            }
        }else{
            for (var k in update_map) {
                if (k!="current_node"){
                    update.set(k,update_map.get(k))
                }
            }
        }

        update.update();
    }
}
common.getNewDayToDayWithOutTimeStr = function(date){
    var dayStr = '';
    return date.getFullYear() + '-' +common.getMonthToMon(date.getMonth())+ '-' +common.getDayToDayStr((date.getDate()).toString());
}
common.getNewDayToDayStr = function(date){
    var dayStr = '';
    return date.getFullYear() + '-' +common.getMonthToMon(date.getMonth())+ '-' +common.getDayToDayStr((date.getDate()).toString()) + ' ' +common.getDayToDayStr((date.getHours()).toString()) + ':' +common.getDayToDayStr((date.getMinutes()).toString()) + ':' +common.getDayToDayStr((date.getSeconds()).toString());
}
common.getNewDayToDayStrForInsert = function(date){
    var dayStr = '';
    return date.getFullYear() + '-' +common.getMonthToMon(date.getMonth())+ '-' +common.getDayToDayStr((date.getDate()).toString()) + 'T' +common.getDayToDayStr((date.getHours()).toString()) + ':' +common.getDayToDayStr((date.getMinutes()).toString()) + ':' +common.getDayToDayStr((date.getSeconds()).toString()) + '+08:00';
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
            var value = common.isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
            logmsg("==========value=========" + value)
            // 230524 gaoyang 增加客户、起运港、目的港
            if (value_title_list[k] == 'customer' && value == '') {
                value = common.isNullOrEmpty(data[i].get("terminal_customer")) ? '' : data[i].get("terminal_customer").toString();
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
// 发起订舱委托确认-自动发送邮件给货代和关务
common.tmDesignateServprovCreateEmailFunc = function($,rows,aux,contact_list){
    var require_etd = common.isNullOrEmpty(aux.require_etd) ? '' : common.getDateStr(aux.require_etd);
    var require_eta = common.isNullOrEmpty(aux.require_eta) ? '' : common.getDateStr(aux.require_eta);
    var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
    // 1、构造excel数据
    var ob_id_str = '';
    var ob_id_list=common.arrayList()
    for (var i = 0; i < rows.length; i++) {
        ob_id_str = "'" + rows[i].id + "'";
        ob_id_list.add(rows[i].id)
        var select_sql = "select ob.booking_file,ob.refer_email,ob.plan_arrange_date,ob.opi_number,ob.booking_remark,ob.booking_no as booking_no,ob.terminal_customer as head_terminal_customer,ob.bl_no as bl_no,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.order_base_no as order_base_no,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term as inco_term,portofl.name as s_port,portofd.name as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.order_base_line_no as order_base_line_no,obl.lot_no as lot_no,obl.ctr as ctr,obl.product_code as product_code,obl.power as power,obl.qty as qty,lsour.name as location_name,lsour.province as province,lsour.city as city,lsour.description as description,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_name as dest_location_name,ob.early_pickup_date as early_pickup_date,ob.f_etd as f_etd,obl.source_location_id from tri_tm_order_base ob left join tri_tm_order_base_line obl on obl.order_base_id = ob.id left join tri_md_location portofl on ob.port_of_source_location_id = portofl.id left join tri_md_location portofd on portofd.id = ob.port_of_dest_location_id left join tri_md_location lsour on obl.source_location_id = lsour.id where obl.scp_deleted!='Y' and  ob.id in ("+ ob_id_str +")"+"order by obl.gpi_no";
        logmsg("============select_sql=============" + select_sql)
        var data = $.queryService.jdbcTemplate.queryForList(select_sql);
        logmsg("=========查到的数据为"+common.toJson(data))
        data=common.sort_by_gpi($,data)
        logmsg("=========排序后的数据为"+common.toJson(data))
        var box_sql = "select ob.order_base_no,b.container_mode,b.container_quantity from tri_tm_box_volume_line b left join tri_tm_order_base ob on ob.id = b.order_base_id where b.order_base_id in ("+ ob_id_str +")";
        var box_data = $.queryService.jdbcTemplate.queryForList(box_sql);

        var region_list = new java.util.HashSet();
        var work_group_list = new java.util.HashSet();
        var refer_email_list = new java.util.HashSet();
        var image_code_list = new java.util.HashSet();
        if (data.size() <= 0) {
            throw '未查到基础订单数据，请刷新后重试'
        }else {
            for (var j = 0; j < data.length; j++) {
                data[j].put("require_etd",require_etd); //要求ETD
                data[j].put("require_eta",require_eta); //要求ETA
                data[j].put("destination_port_free_date",aux.destination_port_free_date); //目的港免箱期
                data[j].put("carrier",aux.carrier); //委托货代
                data[j].put("f_etd",aux.f_etd); //驳船ETD
                if(!common.isNullOrEmpty(data[j].source_location_id)){
                   var location_contacts= $.queryService.select("md_location_with_contact_query").eq("id",data[j].source_location_id).findAll("contact__name","contact__phone")
                   if(location_contacts.size()>0){
                       data[j].put("contact__name",location_contacts[0].contact__name);
                       data[j].put("contact__phone",location_contacts[0].contact__phone);
                   }
                }else{
                    data[j].put("contact__name","");
                    data[j].put("contact__phone","");
                }
                region_list.add(data[j].region);
                work_group_list.add(data[j].log_work_group);
                refer_email_list.add(data[j].refer_email);
                //image_code_list.add(common.isNullOrEmpty(data[j].booking_file)?null:data[j].booking_file.substring(data[j].booking_file.indexOf("=")+1))
                // image_group.split('|');
                if(!common.isNullOrEmpty(data[j].booking_file)){
                    var file_list= data[j].booking_file.split('|');
                    for (var mk = 0; mk < file_list.length; mk++) {
                        image_code_list.add(file_list[mk].substring(file_list[mk].lastIndexOf("=")+1,file_list[mk].length))
                    }
                }
                logmsg("====image_code_list为"+image_code_list)
            }
        }

        // 2、构造邮件
        // 2.1、标题
        var bl_event_list=$.queryService.select("tm_bl_event").in("order_base_id",ob_id_list).eq("bl_event_code","booking_cancel").findAll("bl_event_code");
        var carrier = common.isNullOrEmpty(aux.carrier)?'': aux.carrier
        var dc_time=common.formatDateTime(common.now(), 'yyyy-MM-dd').toString()
        var title="订舱委托("+ carrier + "/" + rows[i].inco_term + "/" + rows[i].portofd__name + "/" + rows[i].opi_number + "/" + rows[i].customer +")"+"/" + rows[i].release_batch +"/"+dc_time+(bl_event_list.length>0?"[更新]":"");
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
            title="订舱委托("+ carrier + "/" + rows[i].inco_term + "/" + rows[i].portofd__name + "/" + rows[i].opi_number + "/"+ rows[i].customer +")(测试)"+"/" + rows[i].release_batch +"/"+dc_time+(bl_event_list.length>0?"[更新]":"");
        }
        // 2.2、正文
        var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
        content += "<h4>订舱备注:"+(common.isNullOrEmpty(data[0].booking_remark)?"":data[0].booking_remark)+"</h4>"
        content += "<h4>订舱委托邮件提醒，具体信息如下：</h4>"

        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='0.5px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>区域</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>PI到行</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>托书号/订舱号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>shipper</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>供应商</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>航程(ETD起运港ETA目的港)</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船ETD</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>客户名</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>贸易方式</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>免用箱</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>物流操作人员</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>end  coustmer</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>预计提货时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>UTILITY  OR DISTRIBUTION</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>计划放货日期</th></tr>"
        var user_map = common.hashMap();
        for (var k = 0; k < data.length; k++) {
            var user = data[k].update_user
            if (!user_map.get(data[k].update_user)) {
                var user_list = $.queryService.select("choice").eq("category","user_id").eq("value",data[k].update_user).findAll();
                if (user_list.length > 0) {
                    user_map.put(data[k].update_user,user_list[0].label);
                    user = user_list[0].label;
                }
            }else {
                user = user_map.get(data[k].update_user);
            }
            data[k].early_pickup_date = common.isNullOrEmpty(data[k].early_pickup_date) ? '' : data[k].early_pickup_date.toString().substring(0,10);
            data[k].require_etd = common.isNullOrEmpty(data[k].require_etd) ? '' : data[k].require_etd.toString().substring(0,10);
            data[k].require_eta = common.isNullOrEmpty(data[k].require_eta) ? '' : data[k].require_eta.toString().substring(0,10);
            data[k].port_of_source_location_name = common.isNullOrEmpty(data[k].port_of_source_location_name) ? '' : data[k].port_of_source_location_name;
            data[k].port_of_dest_location_name = common.isNullOrEmpty(data[k].port_of_dest_location_name) ? '' : data[k].port_of_dest_location_name;
            data[k].customer = common.isNullOrEmpty(data[k].customer) ? '' : data[k].customer;
            data[k].booking_no = common.isNullOrEmpty(data[k].booking_no) ? '' : data[k].booking_no;
            data[k].booking_remark = common.isNullOrEmpty(data[k].booking_remark) ? '' : data[k].booking_remark;
            data[k].plan_arrange_date = common.isNullOrEmpty(data[k].plan_arrange_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].plan_arrange_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
            data[k].f_etd = common.isNullOrEmpty(data[k].f_etd) ? '' : data[k].f_etd.toString().substring(0,10);
            data[k].gpi_no = common.isNullOrEmpty(data[k].gpi_no) ? '' : data[k].gpi_no;
            data[k].bl_no = common.isNullOrEmpty(data[k].bl_no) ? '' : data[k].bl_no;
            data[k].destination_port_free_date = common.isNullOrEmpty(data[k].destination_port_free_date) ? '' : data[k].destination_port_free_date;
            data[k].head_terminal_customer = common.isNullOrEmpty(data[k].head_terminal_customer) ? '' : data[k].head_terminal_customer;
            data[k].CHANNEL = common.isNullOrEmpty(data[k].CHANNEL) ? '' : data[k].CHANNEL;


            content = content + "<tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].region +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].gpi_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].BL_NO +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].booking_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].new_ac_set +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].carrier +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ ((common.isNullOrEmpty(data[k].require_etd) && _isNullOrEmpty(data[k].require_eta)) ? '' : (data[k].require_etd +"("+ data[k].port_of_source_location_name +")/"+ data[k].require_eta+"("+ data[k].port_of_dest_location_name +")"))+"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].f_etd +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].customer +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].INCO_TERM +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].destination_port_free_date +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ user +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].head_terminal_customer +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].early_pickup_date +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].CHANNEL +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].plan_arrange_date +"</td></tr>";
        }
        content = content + "</table>"


        content += "<META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>箱型箱量信息如下：</h4>"

        //正文新增箱型箱量
        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='0.5px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>基础订单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>箱型</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>箱量</th></tr>"
        for (var b = 0; b < box_data.length; b++) {
            box_data[b].order_base_no = _isNullOrEmpty(box_data[b].order_base_no) ? '' : box_data[b].order_base_no;
            box_data[b].container_mode = _isNullOrEmpty(box_data[b].container_mode) ? '' : box_data[b].container_mode;
            box_data[b].container_quantity = _isNullOrEmpty(box_data[b].container_quantity) ? '' : box_data[b].container_quantity;
            content = content + "<tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ box_data[b].order_base_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ box_data[b].container_mode +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ box_data[b].container_quantity +"</td></tr>";
        }
        content = content + "</table>"
        content = content + "<h5>谢谢！</h5></body></html>"
        // 2.3、邮箱列表
        var emailList = common.arrayList();//接收邮箱列表
        if(rows[0].execute_bu=='TBU'){
            //承运商邮箱添加
            if (contact_list.size()>0) {
                contact_list.forEach(function (contact){
                    emailList.add(contact.email)
                })
            }
            //生成订舱委托的人
            var user = $.userName;
            var user_num=$.queryService.select("user").eq("user_gid", user).findAll("email");
            if(user_num.size()>0){
                emailList.add(user_num[0].email)
            }
        }else{
            if (region_list.size() <= 0) {
                throw '未查询到销售区域，无法发送关务邮件，请检查基础订单销售区域数据是否完善'
            }else {
                var log_work_group_list1 = common.arrayList();
                region_list.forEach(function(setr){
                    log_work_group_list1.add(setr)
                })
                logmsg("======log_work_group_list====" + region_list);
                logmsg("======log_work_group_list1====" + log_work_group_list1);
                var basemodel_list = $.queryService.select("md_base_data").eq("query_type","SALES_AREA_TO_CUS_EMAIL").in("sou1",log_work_group_list1).findAll();
                if (basemodel_list.size() <= 0) {
                    throw '未查询到区域'+ log_work_group_list1 +'对应的关务邮箱，请先维护[SALES_AREA_TO_CUS_EMAIL]基础数据'
                }else {
                    for (var k = 0; k < basemodel_list.length; k++) {
                        if (!common.isNullOrEmpty(basemodel_list[k].des)){
                            emailList.add(basemodel_list[k].des);
                        }
                    }
                }
            }
            //承运商邮箱添加
            if (contact_list.size()>0) {
                contact_list.forEach(function (contact){
                    emailList.add(contact.email)
                })
            }
            //填写的指代邮箱不为空 也发给指代邮箱
            if(refer_email_list.size()>0){
                var p = new RegExp("[\u4e00-\u9fa5]")
                refer_email_list.forEach(function (refer_email) {
                    if (!common.isNullOrEmpty(refer_email)) {
                        var emailSplitList = refer_email.toString().split(',');
                        for (var nnn = 0; nnn < emailSplitList.length; nnn++) {
                            if(p.test(emailSplitList[nnn])){
                                throw "指代邮箱"+emailSplitList[nnn]+"邮箱格式不正确,请重新维护"
                            }else{
                                emailList.add(emailSplitList[nnn])
                            }
                        }
                    }
                })
            }
            //物流工作组邮件
            if (work_group_list.size() <= 0){
                throw '未查询到物流工作组，无法发送物流工作组邮件，请检查基础订单物流工作组数据是否完善'
            }else {
                var work_group_list1=common.arrayList()
                work_group_list.forEach(function (log_work_group) {
                    work_group_list1.add(log_work_group)
                })
                var work_group_emails = $.queryService.select("md_organization_with_user_query").isNull("user__expiration_time").in("working_group_sub_name",work_group_list1).findAll();
                if(work_group_emails.size()>0){
                    work_group_emails.forEach(function (work_email){
                        emailList.add(work_email.user__email);
                    })
                }
            }
        }

        logmsg("最后的emailList=========="+emailList);
        var emailFinalList = common.getFinalEmailList(emailList);
        var file_name="订舱委托("+aux.carrier+data[0].opi_number+").xls"
        var file_return = common.tmDesignateServprovCreateEmail($,data,ob_id_str,file_name);
        //var fileName = "订舱委托("+ aux.carrier +").xls"
        var file_list=common.arrayList()
        var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
        var code1 = $.documentService.save(document)
        file_list.add(code1)
        if(image_code_list.size()>0){
            image_code_list.forEach(function (image_code){
                if(!common.isNullOrEmpty(image_code)){
                    file_list.add(image_code)
                }
            })
        }

        //记录邮件发送日志
        var email_log_map=common.hashMap()
        email_log_map.put("email_type","生成订舱委托")
        email_log_map.put("email_from","mail.trinasolar.com")
        email_log_map.put("email_to",emailFinalList)
        email_log_map.put("email_title",title)
        email_log_map.put("email_text",content)
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("tm_email_log",email_log_map);
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
            //测试环境
            var email_list=common.arrayList()
            email_list.add('719603766@qq.com')
            messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }else{
            //生产
            messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }
    }

}
/*按照gpi排序*/
common.sort_by_gpi=function ($,line_list) {
    var map_group = common.hashMap();
    var list_other = common.arrayList();

    for(var i=0; i<line_list.length; i++){
        var gpi_no = line_list[i].gpi_no;
        var gpi_list = common.isNullOrEmpty(gpi_no)?common.arrayList():gpi_no.split('-');
        if(gpi_list.length <= 4){
            list_other.add(line_list[i])
        }else if(gpi_list.length == 5){
            //四个-的情况
            if(!map_group.get(gpi_no)){
                line_list[i].put("sort","00000");
                var list = common.arrayList();
                list.add(line_list[i])
                map_group.put(gpi_no,list)
            }else{
                line_list[i].put("sort","00000");
                map_group.get(gpi_no).add(line_list[i])
            }
        }else{
            var sss = gpi_list[0]+'-'+gpi_list[1]+'-'+gpi_list[2]+'-'+gpi_list[3]+'-'+gpi_list[4];
            if(!map_group.get(sss)){
                line_list[i].put("sort",common.PrefixInteger(gpi_list[gpi_list.length-1],5));
                var list = common.arrayList();
                list.add(line_list[i])
                map_group.put(sss,list)
            }else{
                line_list[i].put("sort",common.PrefixInteger(gpi_list[gpi_list.length-1],5));
                map_group.get(sss).add(line_list[i])
            }
        }
    }
    logmsg("=========map_group为"+common.toJson(map_group))
    map_group.forEach(function (key,list) {
        var n=list.size()
        for (var i = 0; i < n - 1; i++) {
            for (var j = 0; j < n - i - 1; j++) {
                var obj1 = list[j];
                var obj2 = list[j + 1];
                if (parseInt(obj1.sort) > parseInt(obj2.sort)){
                    list[j]=obj2;
                    list[j+1]=obj1;
                }
            }
        }
        list_other.addAll(list);
        logmsg("===list为"+common.toJson(list))
    })
    return list_other
}

// 订舱委托提醒邮件
common.tmDesignateServprovCreateEmail = function($,data,ob_gid_str,file_name){
    logmsg("============tmDesignateServprovCreateEmail===============");


    // 1、构造填入数据
    // 1.1、箱型箱量数据
    var box_sql = "select ob.order_base_no,b.container_mode,b.container_quantity from tri_tm_box_volume_line b left join tri_tm_order_base ob on ob.id = b.order_base_id where b.order_base_id in ("+ ob_gid_str +")";
    var box_data = $.queryService.jdbcTemplate.queryForList(box_sql);

    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('订舱需求信息'); //创建sheet页
    var sheet2 = workbook.createSheet('箱型箱量'); //创建sheet页
    sheet1.setColumnWidth(0, 16*256);  //列宽
    sheet1.setColumnWidth(1, 12*256);  //列宽
    sheet1.setColumnWidth(2, 12*256);  //列宽
    sheet1.setColumnWidth(3, 12*256);  //列宽
    sheet1.setColumnWidth(4, 12*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(5, 12*256);  //列宽
    sheet1.setColumnWidth(6, 12*256);  //列宽
    sheet1.setColumnWidth(7, 12*256);  //列宽
    sheet1.setColumnWidth(8, 12*256);  //列宽
    sheet1.setColumnWidth(9, 12*256);  //列宽
    sheet1.setColumnWidth(10, 12*256);  //列宽
    sheet1.setColumnWidth(11, 12*256);  //列宽
    sheet1.setColumnWidth(12, 12*256);  //列宽
    sheet1.setColumnWidth(13, 12*256);  //列宽
    sheet1.setColumnWidth(14, 12*256);  //列宽
    sheet1.setColumnWidth(15, 12*256);  //列宽
    sheet1.setColumnWidth(16, 12*256);  //列宽
    sheet1.setColumnWidth(17, 12*256);  //列宽
    sheet1.setColumnWidth(18, 12*256);  //列宽
    sheet1.setColumnWidth(19, 12*256);  //列宽
    sheet1.setColumnWidth(20, 12*256);  //列宽
    sheet1.setColumnWidth(21, 12*256);  //列宽
    sheet1.setColumnWidth(22, 12*256);  //列宽
    sheet1.setColumnWidth(23, 12*256);  //列宽
    sheet1.setColumnWidth(24, 16*256);  //列宽
    sheet1.setColumnWidth(25, 12*256);  //列宽
    sheet1.setColumnWidth(26, 18*256);  //列宽
    sheet1.setColumnWidth(27, 18*256);  //列宽
    sheet2.setColumnWidth(0, 16*256);  //列宽
    sheet2.setColumnWidth(1, 12*256);  //列宽
    sheet2.setColumnWidth(2, 12*256);  //列宽

    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["基础订单号","销售区域","提单号","销售类型","客户名称","OPI NO","物流工作组","贸易条款","起运港","目的港","要求ETA","要求ETD","要求免箱期","委托货代","明细行号","LotNo","Type","Power","Qty","托数","GPI","片源","发货地名称","发货省份","发货城市","发货详细地址","发货联系人","发货联系人电话"];
    var value_title_list = ["order_base_no","region","bl_no","channel","customer","opi_number","log_work_group","inco_term","s_port","d_port","require_eta","require_etd","destination_port_free_date","carrier","order_base_line_no","lot_no","product_code","power","qty","pallets","gpi_no","pcs_source","location_name","province","city","description","contact__name","contact__phone"];
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    var cell0Style2 = createCellStyleFun(workbook,false,'grey_25_percent','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
        var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
        if(cell0Value_count>13){
            row0_cell.setCellStyle(cell0Style2);
        }else {
            row0_cell.setCellStyle(cell0Style1);
        }
        row0_cell.setCellValue(cell0Value);
        cell0Value_count++;
    })

    var sheet2_row0 = sheet2.createRow(0);  //第一行
    var value_title_list2 = ["order_base_no","container_mode","container_quantity"];
    var cell0Style = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    for (var i = 0; i < 3; i++) {
        var sheet2_row0_cell = sheet2_row0.createCell(i);
        sheet2_row0_cell.setCellStyle(cell0Style);
        if (i == 0) {
            sheet2_row0_cell.setCellValue("基础订单号");
        }else if (i == 1) {
            sheet2_row0_cell.setCellValue("箱型");
        }else {
            sheet2_row0_cell.setCellValue("箱量");
        }
    }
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
            if (value_title_list[k]=='qty' || value_title_list[k]=='power' || value_title_list[k]=='pallets'){
                var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]);
            }else{
                var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
            }
            logmsg("==========value=========" + value)
            rown_cellk.setCellValue(value);
        }
        rowNum++;
    }
    var rowNum2 = 1;
    for (var i = 0; i < box_data.length; i++) {
        // 创建数据行对象
        var rown = sheet2.createRow(rowNum2);
        // 根据顺序设置style及填写数据
        for (var k = 0; k < value_title_list2.length; k++) {
            var rown_cellk2 = rown.createCell(k);
            rown_cellk2.setCellStyle(cellStyle);
            logmsg("=======value_title_list2[k]========" + value_title_list2[k])
            logmsg("==========box_data[i]=========" + box_data[i])
            logmsg("==========box_data[i].get(value_title_list2[k])=======" + box_data[i].get(value_title_list2[k]))
            var value = _isNullOrEmpty(box_data[i].get(value_title_list2[k])) ? '' : box_data[i].get(value_title_list2[k]).toString();
            logmsg("==========value=========" + value)
            rown_cellk2.setCellValue(value);
        }
        rowNum2++;
    }

    // 返回文件信息
    var outstream = new ByteArrayOutputStream();
    workbook.write(outstream);
    workbook.close();
    var file_return = common.hashMap();
    file_return.put("filename",file_name);
    file_return.put("outstream",outstream);
    return file_return;
}
common.excludeSpecial = function(s){
    if(common.isNull(s)==""){
        return s;
    }
    // 去掉转义字符
    s = s.replace(/[\'\"\\\/\b\f\n\r\t]/g, '');
    // 去掉特殊字符
    //var str="./55~!@#$%^&*()[]{},./-_？~！@#￥%……&*（）{【《》】}，。、";
    s = s.replace(/[\，\。\、\！\￥\……\）\（\【\】\》\《\@\@\？\[\]\.\/\_\,\!\|\~\`\(\)\#\$\%\^\&\*\{\}\:\;\"\L\<\>\?]/g, '');
    return s;
}
common.isNull = function(arg1){
    return arg1!=null ?arg1:"";
}
// 修改船期提醒邮件附件
common.tm_shipping_schedule_email_attachment = function($,data,ob_id_str){
    // 1、构造填入数据
    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('修改船期'); //创建sheet页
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
    sheet1.setColumnWidth(39, 16*256);  //列宽
    sheet1.setColumnWidth(40, 16*256);  //列宽
    sheet1.setColumnWidth(41, 16*256);  //列宽
    sheet1.setColumnWidth(42, 16*256);  //列宽

    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据订单类型
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["基础订单号","销售区域","销售类型","客户名称","OPI NO","物流工作组","贸易条款","起运港","目的港","订舱确认时间","船公司","船名船次","驳船船名船次","提单号","订舱号","预计开船时间","目的港免箱期","预计装箱时间","预计到港时间","预计开港日期","预计截港日期","备注","委托货代","明细行号","LotNo","CTR","Type","Power","Qty","托数","片源","发货省份","发货城市","发货详细地址","发货联系人","发货联系人电话","账套","终端客户","GPI","装箱人员","订舱人员","要求ETD","要求ETA"];
    var value_title_list = ["order_base_no","region","channel","customer","opi_number","log_work_group","inco_term","s_port","d_port","event_date","shipowner","m_vsl_voy","s_vsl_voy","bl_no","booking_no","etd","destination_port_free_date","early_pickup_date","eta","epo","epc","booking_remark","carrier","order_base_line_no","lot_no","ctr","type","power","qty","pallets","pcs_source","province","city","description","source_contact_name","source_contact_tel","ac_set","terminal","gpi_no","zx_user","dc_user","require_etd","require_eta"];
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
    file_return.put("filename","修改船期.xls");
    file_return.put("outstream",outstream);
    return file_return;
}

// 发起订舱委托取消-自动发送邮件给货代和关务
common.tmDesignateServprovCancelEmailFunc = function($,rows,aux,cancel_reason,contact_cancel_list){
    var require_etd = _isNullOrEmpty(aux.require_etd) ? '' : common.getDateStr(aux.require_etd);
    var require_eta = _isNullOrEmpty(aux.require_eta) ? '' : common.getDateStr(aux.require_eta);
    var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
    // 1、构造excel数据
    var ob_id_str = '';
    var ob_id_list=common.arrayList()
    for (var i = 0; i < rows.length; i++) {
        ob_id_list.add(rows[i].id)
        if (i == 0) {
            ob_id_str = "'" + rows[0].id + "'";
        }else {
            ob_id_str = ob_id_str + ",'" + rows[i].id + "'";
        }
    }

    var select_sql = "select ob.plan_arrange_date,ob.opi_number,ob.booking_remark,ob.booking_no as booking_no,ob.terminal_customer as head_terminal_customer,ob.bl_no as bl_no,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.order_base_no as order_base_no,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term as inco_term,portofl.name as s_port,portofd.name as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.order_base_line_no as order_base_line_no,obl.lot_no as lot_no,obl.ctr as ctr,obl.product_code as product_code,obl.power as power,obl.qty as qty,lsour.name as location_name,lsour.province as province,lsour.city as city,lsour.description as description,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_name as dest_location_name,ob.early_pickup_date as early_pickup_date,ob.f_etd as f_etd,obl.source_location_id from tri_tm_order_base ob left join tri_tm_order_base_line obl on obl.order_base_id = ob.id left join tri_md_location portofl on ob.port_of_source_location_id = portofl.id left join tri_md_location portofd on portofd.id = ob.port_of_dest_location_id left join tri_md_location lsour on obl.source_location_id = lsour.id where obl.scp_deleted!='Y' and  ob.id in ("+ ob_id_str +")"+"order by obl.gpi_no";
    logmsg("============select_sql=============" + select_sql)
    var data = $.queryService.jdbcTemplate.queryForList(select_sql);
    if(data.size()<=0){
        //基础订单明细全部为已删除的
        select_sql = "select ob.plan_arrange_date,ob.opi_number,ob.booking_remark,ob.booking_no as booking_no,ob.terminal_customer as head_terminal_customer,ob.bl_no as bl_no,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.order_base_no as order_base_no,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term as inco_term,portofl.name as s_port,portofd.name as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.order_base_line_no as order_base_line_no,obl.lot_no as lot_no,obl.ctr as ctr,obl.product_code as product_code,obl.power as power,obl.qty as qty,lsour.name as location_name,lsour.province as province,lsour.city as city,lsour.description as description,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_name as dest_location_name,ob.early_pickup_date as early_pickup_date,ob.f_etd as f_etd,obl.source_location_id from tri_tm_order_base ob left join tri_tm_order_base_line obl on obl.order_base_id = ob.id left join tri_md_location portofl on ob.port_of_source_location_id = portofl.id left join tri_md_location portofd on portofd.id = ob.port_of_dest_location_id left join tri_md_location lsour on obl.source_location_id = lsour.id where obl.scp_deleted='Y' and  ob.id in ("+ ob_id_str +")"+"order by obl.gpi_no";
        data = $.queryService.jdbcTemplate.queryForList(select_sql);
    }
    data=common.sort_by_gpi($,data)
    var region_list = new java.util.HashSet();
    var work_group_list = new java.util.HashSet();
    for (var i = 0; i < data.length; i++) {
        data[i].put("require_etd",require_etd); //要求ETD
        data[i].put("require_eta",require_eta); //要求ETA
        data[i].put("destination_port_free_date",aux.destination_port_free_date); //目的港免箱期
        data[i].put("carrier",aux.carrier); //委托货代
        data[i].put("f_etd",aux.f_etd); //驳船ETD
        if(!common.isNullOrEmpty(data[i].source_location_id)){
            var location_contacts= $.queryService.select("md_location_with_contact_query").eq("id",data[i].source_location_id).findAll("contact__name","contact__phone")
            if(location_contacts.size()>0){
                data[i].put("contact__name",location_contacts[0].contact__name);
                data[i].put("contact__phone",location_contacts[0].contact__phone);
            }
        }else{
            data[i].put("contact__name","");
            data[i].put("contact__phone","");
        }
        region_list.add(data[i].region);
        work_group_list.add(data[i].log_work_group);
    }
    // 2、构造邮件
    // 2.1、标题
    var title="取消订舱委托邮件提醒";
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
        title="取消订舱委托邮件提醒(测试)";
    }
    // 2.2、正文
    var content = "取消订舱委托邮件提醒：\n\t"
    content = content + cancel_reason + "\n\t"
    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>区域</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>PI到行</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>shipper</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>供应商</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>航程(ETD起运港ETA目的港)</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>客户名</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>贸易方式</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>免用箱</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>物流操作人员</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>end  coustmer</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>预计提货时间</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>UTILITY  OR DISTRIBUTION</th></tr>"
    var user_map = common.hashMap();
    for (var k = 0; k < data.length; k++) {
        var user = data[k].update_user
        if (!user_map.get(data[k].update_user)) {
            var user_list = $.queryService.select("choice").eq("category","user_id").eq("value",data[k].update_user).findAll();
            if (user_list.length > 0) {
                user_map.put(data[k].update_user,user_list[0].label);
                user = user_list[0].label;
            }
        }else {
            user = user_map.get(data[k].update_user);
        }
        data[k].early_pickup_date = _isNullOrEmpty(data[k].early_pickup_date) ? '' : data[k].early_pickup_date.toString().substring(0,10);
        data[k].require_etd = _isNullOrEmpty(data[k].require_etd) ? '' : data[k].require_etd.toString().substring(0,10);
        data[k].require_eta = _isNullOrEmpty(data[k].require_eta) ? '' : data[k].require_eta.toString().substring(0,10);
        data[k].port_of_source_location_name = _isNullOrEmpty(data[k].port_of_source_location_name) ? '' : data[k].port_of_source_location_name;
        data[k].port_of_dest_location_name = _isNullOrEmpty(data[k].port_of_dest_location_name) ? '' : data[k].port_of_dest_location_name;

        data[k].customer = _isNullOrEmpty(data[k].customer) ? '' : data[k].customer;
        data[k].terminal_customer = _isNullOrEmpty(data[k].terminal_customer) ? (_isNullOrEmpty(data[k].head_terminal_customer)?'':data[k].head_terminal_customer ): data[k].terminal_customer;

        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000'>"+ data[k].region +"</td><td style='border:0.5px solid #000000'>"+ data[k].gpi_no +"</td><td style='border:0.5px solid #000000'>"+ data[k].new_ac_set +"</td><td style='border:0.5px solid #000000'>"+ data[k].carrier +"</td><td style='border:0.5px solid #000000'>"+((_isNullOrEmpty(data[k].require_etd) && _isNullOrEmpty(data[k].require_eta)) ? '' : (data[k].require_etd +"("+ data[k].port_of_load_location_gid +")/"+ data[k].require_eta+"("+ data[k].port_of_dis_location_gid +")"))    +"</td><td style='border:0.5px solid #000000'>"+ data[k].customer +"</td><td style='border:0.5px solid #000000'>"+ data[k].inco_term +"</td><td style='border:0.5px solid #000000'>"+ data[k].destination_port_free_date +"</td><td style='border:0.5px solid #000000'>"+ user +"</td><td style='border:0.5px solid #000000'>"+ data[k].terminal_customer +"</td><td style='border:0.5px solid #000000'>"+ data[k].early_pickup_date +"</td><td style='border:0.5px solid #000000'>"+ data[k].CHANNEL +"</td></tr>";
    }
    content = content + "</table>"

    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    if(rows[0].execute_bu=='TBU'){
        //承运商邮箱添加
        if (contact_cancel_list.size()>0) {
            contact_cancel_list.forEach(function (contact){
                emailList.add(contact.email)
            })
        }
    }else{
        //承运商邮箱添加
        if (contact_cancel_list.size()>0) {
            contact_cancel_list.forEach(function (contact){
                emailList.add(contact.email)
            })
        }
        if (region_list.size() <= 0) {
            throw '未查询到销售区域，无法发送关务邮件，请检查基础订单销售区域数据是否完善'
        }else {
            var log_work_group_list1 = common.arrayList();
            region_list.forEach(function(setr){
                log_work_group_list1.add(setr)
            })
            logmsg("======log_work_group_list====" + region_list);
            logmsg("======log_work_group_list1====" + log_work_group_list1);
            var basemodel_list = $.queryService.select("md_base_data").eq("query_type","SALES_AREA_TO_CUS_EMAIL").in("sou1",log_work_group_list1).findAll();
            if (basemodel_list.size() <= 0) {
                throw '未查询到区域'+ log_work_group_list1 +'对应的关务邮箱，请先维护[SALES_AREA_TO_CUS_EMAIL]基础数据'
            }else {
                for (var k = 0; k < basemodel_list.length; k++) {
                    if (!common.isNullOrEmpty(basemodel_list[k].des)){
                        emailList.add(basemodel_list[k].des);
                    }
                }
            }
        }

        //物流工作组邮件
        if (work_group_list.size() <= 0){
            throw '未查询到物流工作组，无法发送物流工作组邮件，请检查基础订单物流工作组数据是否完善'
        }else {
            var work_group_list1=common.arrayList()
            work_group_list.forEach(function (log_work_group) {
                work_group_list1.add(log_work_group)
            })
            var work_group_emails = $.queryService.select("md_organization_with_user_query").isNull("user__expiration_time").in("working_group_sub_name",work_group_list1).findAll();
            if(work_group_emails.size()>0){
                work_group_emails.forEach(function (work_email){
                    emailList.add(work_email.user__email);
                })
            }
        }
    }

    logmsg("emailList=========="+emailList);
    var emailFinalList = common.getFinalEmailList(emailList);
    var file_name="取消订舱委托("+aux.carrier+data[0].opi_number+").xls"
    var file_return = common.tmDesignateServprovCreateEmail($,data,ob_id_str,file_name);
    //var fileName = "订舱委托("+ aux.carrier +").xls"
    var file_list=common.arrayList()
    var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
    var code1 = $.documentService.save(document)
    file_list.add(code1)
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type","取消订舱委托")
    email_log_map.put("email_from","mail.trinasolar.com")
    email_log_map.put("email_to",emailFinalList)
    email_log_map.put("email_title",title)
    email_log_map.put("email_text",content)
    email_log_map.put("insert_user",$.userName)
    $.queryService.insert("tm_email_log",email_log_map);
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
        //测试环境
        var email_list=common.arrayList()
        email_list.add('719603766@qq.com')
        messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }else{
        //生产
        messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }
}

/*修改件毛体带附件*/
common.tm_construction_of_jmt_attachments = function($,data){
    // 1、构造填入数据

    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('修改件毛体'); //创建sheet页
    sheet1.setColumnWidth(0, 25*256);  //列宽
    sheet1.setColumnWidth(1, 16*256);  //列宽
    sheet1.setColumnWidth(2, 16*256);  //列宽
    sheet1.setColumnWidth(3, 20*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(4, 20*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(5, 20*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(6, 20*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(7, 20*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(8, 20*256);  //列宽-一个字符256列宽-一个汉字占两个字符


    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据订单类型
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["基础订单行号","关单号","毛重","体积","柜号","产品","功率","数量","每托片数"];
    var value_title_list = ["order_base_line_no","gd_no","net_weight","volume","lot_no","product_code","power","qty","qty_per_pallet"];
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
    file_return.put("filename","修改毛件体.xls");
    file_return.put("outstream",outstream);
    return file_return;
}

common.getFinalEmailList = function(emailList){
  var sets = new java.util.HashSet();
  for (var kkk = 0; kkk < emailList.length; kkk++) {
    if (!common.isNullOrEmpty(emailList[kkk])) {
      var emailSplitList = emailList[kkk].toString().split(',');
      for (var nnn = 0; nnn < emailSplitList.length; nnn++) {
        sets.add(emailSplitList[nnn]);
      }
    }
  }
  var emailFinalList = common.arrayList();
  sets.forEach(function (set) {
      if(!common.isNullOrEmpty(set)){
          emailFinalList.add(set);
      }
  })

  return emailFinalList;
}
//邮件日志-重新发送
actions.re_send_email = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选数据操作';
    }
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var sets = new java.util.HashSet();
        var emailSplitList = row.email_to.toString().replace("[","").replace("]","").split(',');
        logmsg("====替换之后的结果为"+emailSplitList)
        for (var nnn = 0; nnn < emailSplitList.length; nnn++) {
            sets.add(emailSplitList[nnn]);
        }
        var emailFinalList = common.arrayList();
        sets.forEach(function (set) {
            emailFinalList.add(set);
        })
        messageEmailService.send(row.email_title, row.email_text,emailFinalList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码*/
    }
    response.code = 'none';
    response.message = '操作成功'
}

//新页签批量打开文件公共方法
common.openFileByNewWindow = function($, request, response, fileValueList){
  logmsg("=========openFileByNewWindow=====start=====")
  //1、数据不能为空校验
  if (fileValueList.length <= 0) {
    throw '无文件信息，无法查看'
  }
  //2、获取cookie
  var cookies = request.getRequest().getCookies()
  var csrf = ''
  for (var i = 0; i < cookies.length; i++) {
    if (cookies[i].getName() == 'XSRF-TOKEN') {
      csrf = cookies[i].getValue();
      break;
    }
  }
  logmsg("============csrf============" + csrf)
  //3、构造文件url
  var logwireHost = common.get_preference($,'LogwireHost', '');
  var otmHost = common.get_preference($, "Phase5Host", "");
  var url_list = common.arrayList();
  for (var i = 0; i < fileValueList.length; i++) {
    if (!common.isNullOrEmpty(fileValueList[i])) {
      var file_list = fileValueList[i].split('|');
      for (var j = 0; j < file_list.length; j++) {
        var url = 'https://otms.trinasolar.com/api/doc/get/' + file_list[j].split("=")[1];
        if (otmHost.indexOf('otms.trinasolar')<0) {
            url = 'https://otmuat.trinasolar.com/api/doc/get/' + file_list[j].split("=")[1]
        }
        url = url + '?_csrf=' + csrf;

        var url_map = common.hashMap();
        url_map.put("url",url);
        url_list.add(url_map);
      }
    }
  }
  logmsg("============url_list============" + url_list);
  response.setCode('open')
  if (url_list.length ==1) {
      response.appendData(url_list[0])
  }else if (url_list.length > 1) {
      response.appendData(url_list)
      for (var i = 0; i < url_list.length-1; i++) {
          response.appendCode('open')
      }
  }
  logmsg("=========openFileByNewWindow======end======")
}
//运单发送仓库邮件公共方法
common.tmShipmentSendToWarehouseEmailFunc = function($,key,list,status){

    var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
    // 1、构造excel数据
    var shipment_id_list=common.arrayList()
    var update_status_shipment_id_list=common.arrayList()
    var selected_id_list=common.arrayList()
    var carrier_id_list=common.arrayList()
    var order_type=list[0].order_type
    var datas;
    //查找运单信息
    if(order_type.indexOf("国际")==0){
        //国际的
        datas=list
    }else{
        datas=$.queryService.select("tm_warehouse_shipment").eq("bl_no",key).findAll()
    }
    var truck_count = 0;
    var file_list=common.arrayList()
    var reservior_area_id_set=new java.util.HashSet()
    var reservior_area_name_set=new java.util.HashSet()
    var work_group_list = new java.util.HashSet();
    var saler_set_list = new java.util.HashSet();
    var scp_shipping_advice_line_id_set = new java.util.HashSet();

    var is_utility_flag=false
    var is_distribution_flag=false
    var is_rma_flag=false
    datas.forEach(function (item){
        shipment_id_list.add(item.id)
        if( (item.order_type.indexOf("国际")==0 && item.shipment_type=='2') || item.order_type.indexOf("国内")==0){
            truck_count++
        }
    })
    //邮箱附件取勾选运单上的
    list.forEach(function (item){
        if(!common.isNullOrEmpty(item.warehouse_file)){
            var file_list2= item.warehouse_file.split('|');
            for (var mk = 0; mk < file_list2.length; mk++) {
                file_list.add(file_list2[mk].substring(file_list2[mk].lastIndexOf("=")+1,file_list2[mk].length))
            }
        }
        selected_id_list.add(item.id)
        carrier_id_list.add(item.carrier_id)
    })
    //重新查询list
    list=$.queryService.select("tm_warehouse_shipment").in("id",selected_id_list).findAll()
    common.getlinedatas($,list)
    //匹配车次号
    var send_count=common.match_shipment_batch($,list)
    // 2、构造邮件
    // 2.1、标题
    status=common.isNullOrEmpty(status)?(list[0].send_warehouse_email=='1'?"修改":"新建"):status
    // 声明HashSet用于去重（框架要求的Java风格实例化）
    var tempSet = new java.util.HashSet();

    // 遍历datas数组
    for (var j = 0; j < datas.length; j++) {
        // 获取原始pi_no并去除首尾空格，处理空值
        var originalPiNo = datas[j].pi_no || '';
        originalPiNo = originalPiNo.trim();
        if (originalPiNo === '') {
            continue; // 跳过空字符串
        }

        // 按斜杠拆分（基础方法实现）
        var piNoParts = originalPiNo.split('/');
        var validParts = []; // 存储处理后有效的子项

        // 遍历拆分后的每个部分，去除空格并过滤空值（替代map和filter）
        for (var p = 0; p < piNoParts.length; p++) {
            var part = piNoParts[p];
            // 去除首尾空格
            var trimmedPart = '';
            if (part) {
                trimmedPart = part.trim();
            }
            // 只保留非空部分
            if (trimmedPart !== '') {
                validParts.push(trimmedPart);
            }
        }

        // 处理每个有效的子pi_no
        for (var m = 0; m < validParts.length; m++) {
            var currentPart = validParts[m];
            var dashCount = 0;
            var fourthDashIndex = -1;

            // 查找第四个横杠的位置
            for (var i = 0; i < currentPart.length; i++) {
                if (currentPart.charAt(i) === '-') {
                    dashCount++;
                    if (dashCount === 4) {
                        fourthDashIndex = i;
                        break;
                    }
                }
            }

            // 截取第四个横杠后的字符串
            var processedPiNo = (fourthDashIndex !== -1)
                ? currentPart.substring(fourthDashIndex + 1)
                : currentPart;

            // 添加到HashSet自动去重
            tempSet.add(processedPiNo);
        }
    }
    var temp_list=[]
    tempSet.forEach(function (te){
        temp_list.push(te)
    })
    var pi_no = temp_list.join('/').toString();

    logmsg("===最后输出的pi_no为"+pi_no)
    var title="发货通知:["+status+"]-["+datas[0].insert_user_label+"]-"+datas[0].customer_name+"-"+pi_no+"-"+datas[0].sales_area+"-"+datas[0].inco_term+"-"+datas[0].bl_no+"("+truck_count+"车)-第"+send_count+"封";
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
        title="发货通知:["+status+"]-["+datas[0].insert_user_label+"]-"+datas[0].customer_name+"-"+pi_no+"-"+datas[0].sales_area+"-"+datas[0].inco_term+"-"+datas[0].bl_no+"("+truck_count+"车)-第"+send_count+"封(测试)";
    }
    // 2.2、正文
    var content="";
    if(order_type.indexOf("国际")==0){
        var line_datas=$.queryService.select("tm_shipment_line_with_sp").ne("scp_deleted","Y").in("shipment_id",shipment_id_list).findAll()
        content= "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>BL</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Region</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Lot No.</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>GPI No.</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Type</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Power</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Qty</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Customer</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Total Vol(w)</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Wrehouse</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Container No.</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Seal No.</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>TARE Weight</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Truck No.</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>PKGS</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>GW</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>MEA</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Remark</th></tr>"
        for (var n = 0; n < line_datas.length; n++) {
            line_datas[n].sp__bl_no=common.isNullOrEmpty(line_datas[n].sp__bl_no)?"":line_datas[n].sp__bl_no
            line_datas[n].region=common.isNullOrEmpty(line_datas[n].region)?"":line_datas[n].region
            line_datas[n].lot_no=common.isNullOrEmpty(line_datas[n].lot_no)?"":line_datas[n].lot_no
            line_datas[n].gpi=common.isNullOrEmpty(line_datas[n].gpi)?"":line_datas[n].gpi
            line_datas[n].product_name=common.isNullOrEmpty(line_datas[n].product_name)?"":line_datas[n].product_name
            line_datas[n].power=common.isNullOrEmpty(line_datas[n].power)?"":line_datas[n].power
            line_datas[n].qty=common.isNullOrEmpty(line_datas[n].qty)?"":line_datas[n].qty
            line_datas[n].sp__customer_name=common.isNullOrEmpty(line_datas[n].sp__customer_name)?"":line_datas[n].sp__customer_name
            line_datas[n].total_power=common.isNullOrEmpty(line_datas[n].total_power)?"":line_datas[n].total_power
            line_datas[n].reservoir_area=common.isNullOrEmpty(line_datas[n].reservoir_area)?"":line_datas[n].reservoir_area
            line_datas[n].sp__container_no=common.isNullOrEmpty(line_datas[n].sp__container_no)?"":line_datas[n].sp__container_no
            line_datas[n].sp__seal_no=common.isNullOrEmpty(line_datas[n].sp__seal_no)?"":line_datas[n].sp__seal_no
            line_datas[n].net_weight=common.isNullOrEmpty(line_datas[n].net_weight)?"":line_datas[n].net_weight
            line_datas[n].sp__truck_no=common.isNullOrEmpty(line_datas[n].sp__truck_no)?"":line_datas[n].sp__truck_no
            line_datas[n].qty=common.isNullOrEmpty(line_datas[n].qty)?"":line_datas[n].qty
            line_datas[n].weight=common.isNullOrEmpty(line_datas[n].weight)?"":line_datas[n].weight
            line_datas[n].voulme=common.isNullOrEmpty(line_datas[n].voulme)?"":line_datas[n].voulme
            line_datas[n].order_remark=common.isNullOrEmpty(line_datas[n].order_remark)?"":line_datas[n].order_remark
            reservior_area_id_set.add(line_datas[n].reservoir_area_id)

            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000'>"+ line_datas[n].sp__bl_no +"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].region +"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].lot_no +"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].gpi +"</td><td style='border:0.5px solid #000000'>"+line_datas[n].product_name+"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].power +"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].qty +"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].sp__customer_name +"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].total_power +"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].reservoir_area +"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].sp__container_no +"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].sp__seal_no +"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].net_weight+"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].sp__truck_no+"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].qty+"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].weight+"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].voulme+"</td><td style='border:0.5px solid #000000'>"+ line_datas[n].order_remark+"</td></tr>";
        }
        content = content + "</table>"
    }else{
        var contacts=$.queryService.select("md_contact").eq("location_id",list[0].dest_location_id).findAll()
        if(!common.isNullOrEmpty(list[0].warehouse_file_remark)){
            content = list[0].warehouse_file_remark.replaceAll("\r?\n", "<br>")+"<br>"
        }
        if(contacts.size()>0){
            content+=list[0].dest__description+"-"+contacts[0].name+"-"+contacts[0].phone+"\n\t"
        }else{
            content+= list[0].dest__description+"\n\t"
        }
        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' style='border-collapse:collapse; width:100%; max-width:1400px; font-size:14px;'>" +
            "<tr style='background:#fff;border-bottom:solid 1px #000000'>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>要求提货时间</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>运单号</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>车型</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>车牌号</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>司机姓名/驾驶证号</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>手机号</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>单车托数</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>单车片数</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>型号</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>功率</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>电流档位</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>仓库</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>客户</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>OPI_NO</th>" +
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: normal; white-space: normal;' bgcolor='#FFFF00'>其他备注</th>"+
            "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: normal; white-space: normal;' bgcolor='#FFFF00'>车次数</th></tr>";

        for (var k = 0; k < list.length; k++) {
            list[k].early_pickup_date = common.isNullOrEmpty(list[k].early_pickup_date) ? '' : common.formatDateTime(list[k].early_pickup_date, 'yyyy-MM-dd');
            list[k].truck_no = common.isNullOrEmpty(list[k].truck_no) ? "" : list[k].truck_no;
            list[k].pi_no = common.isNullOrEmpty(list[k].pi_no) ? "" : list[k].pi_no;
            list[k].driver_name = common.isNullOrEmpty(list[k].driver_name) ? "" : list[k].driver_name;
            list[k].driver_tel = common.isNullOrEmpty(list[k].driver_tel) ? "" : list[k].driver_tel;
            list[k].line_product_name = common.isNullOrEmpty(list[k].line_product_name) ? "" : list[k].line_product_name;
            // 增加除以零的保护
            list[k].single_power = common.isNullOrEmpty(list[k].single_power) ? (common.isNullOrEmpty(list[k].qty) || list[k].qty == 0 ? "" : (list[k].power / list[k].qty)) : list[k].single_power;
            list[k].current_grading = common.isNullOrEmpty(list[k].combined_current_grading) ? list[k].current_grading : list[k].combined_current_grading;
            list[k].warehouse_name = common.isNullOrEmpty(list[k].warehouse_name) ? "" : list[k].warehouse_name;
            list[k].customer_name = common.isNullOrEmpty(list[k].customer_name) ? "" : list[k].customer_name;
            list[k].term_location_text = common.isNullOrEmpty(list[k].term_location_text) ? "" : list[k].term_location_text;
            list[k].final_index = list[k].total+"-"+list[k].index
            list[k].warehouse_remark = common.isNullOrEmpty(list[k].warehouse_remark) ? (list[k].warehouse_name) : list[k].warehouse_remark;

            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].early_pickup_date + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].shipment_no + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].equipment + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].truck_no + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].driver_name + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].driver_tel + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].pallets + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].qty + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].line_product_name + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].single_power + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].current_grading + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].warehouse_remark + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].customer_name + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].pi_no + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px;'>" + list[k].term_location_text + "</td>" +
                "<td style='border:0.5px solid #000000; padding:8px 12px; word-break: break-word;'>" + list[k].final_index + "</td></tr>";

            if (list[k].channel == 'UTILITY') {
                is_utility_flag = true;
            }
            if (list[k].channel == 'DISTRIBUTION') {
                is_distribution_flag = true;
            }
            if (list[k].business_type == 'RMA业务') {
                is_rma_flag = true;
            }
            update_status_shipment_id_list.add(list[k].id);
        }

        content = content + "</table>"+"<br><br><br>"
        content = content +"委托书号下所有明细:"+"<br>"
        var line_total_power=0
        var line_total_qty=0
        var line_total_pallets=0
        var line_datas=$.queryService.select("tm_shipment_line_with_sp").ne("scp_deleted","Y").in("shipment_id",shipment_id_list).findAll()
        for (var n = 0; n < line_datas.length; n++) {
            line_total_power+=(line_datas[n].power * line_datas[n].qty)
            line_total_qty+=line_datas[n].qty
            line_total_pallets+=line_datas[n].pallets
            if(!common.isNullOrEmpty(line_datas[n].sp__saler)){
                saler_set_list.add(line_datas[n].sp__saler)
            }
        }
        content = content +"总功率:"+line_total_power+"&nbsp;"+"总片数:"+line_total_qty+"&nbsp;"+"总托数:"+line_total_pallets+"&nbsp;"
        content+= "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' style='border-collapse:collapse; width:100%; max-width:1200px;'>"  // 增加表格宽度控制
// 表头样式增加padding
        content+= "<tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>库区</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>账套</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>Lot No.</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>Customer PI No.</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>Type</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>Power</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>Qty</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>免费件数</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>实际发货区域</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>busbar</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>color</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>电流分档</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>片源</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>托数</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>Sub Region</th>"
        content+= "<th style='border:0.5px solid #000000; padding:8px 12px; word-break: keep-all; white-space: nowrap;' bgcolor='#FFFF00'>销售员</th></tr>"
        for (var n = 0; n < line_datas.length; n++) {
            line_datas[n].reservoir_area=common.isNullOrEmpty(line_datas[n].reservoir_area)?"":line_datas[n].reservoir_area
            line_datas[n].new_ac_set=common.isNullOrEmpty(line_datas[n].new_ac_set)?line_datas[n].sp__clearing_company:line_datas[n].new_ac_set
            line_datas[n].lot_no=common.isNullOrEmpty(line_datas[n].lot_no)?"":line_datas[n].lot_no
            line_datas[n].gpi=common.isNullOrEmpty(line_datas[n].gpi)?"":line_datas[n].gpi
            line_datas[n].product_name=common.isNullOrEmpty(line_datas[n].product_name)?"":line_datas[n].product_name
            line_datas[n].power=common.isNullOrEmpty(line_datas[n].power)?"":line_datas[n].power
            line_datas[n].qty=common.isNullOrEmpty(line_datas[n].qty)?"":line_datas[n].qty
            line_datas[n].free_qty=common.isNullOrEmpty(line_datas[n].free_qty)?"":line_datas[n].free_qty
            line_datas[n].region=common.isNullOrEmpty(line_datas[n].region)?"":line_datas[n].region
            line_datas[n].busbar=common.isNullOrEmpty(line_datas[n].busbar)?"":line_datas[n].busbar
            line_datas[n].color=common.isNullOrEmpty(line_datas[n].color)?"":line_datas[n].color
            line_datas[n].current_grading=common.isNullOrEmpty(line_datas[n].current_grading)?"":line_datas[n].current_grading
            line_datas[n].pcs_source=common.isNullOrEmpty(line_datas[n].pcs_source)?"":line_datas[n].pcs_source
            line_datas[n].pallets=common.isNullOrEmpty(line_datas[n].pallets)?"":line_datas[n].pallets
            line_datas[n].sp__salesman_responsible_area=common.isNullOrEmpty(line_datas[n].sp__salesman_responsible_area)?"":line_datas[n].sp__salesman_responsible_area
            line_datas[n].sp__saler=common.isNullOrEmpty(line_datas[n].sp__saler)?"":line_datas[n].sp__saler
            reservior_area_id_set.add(line_datas[n].reservoir_area_id)
            scp_shipping_advice_line_id_set.add(line_datas[n].shipping_advice_line_id)
            reservior_area_name_set.add(line_datas[n].reservoir_area)
            line_total_power+=(line_datas[n].power * line_datas[n].qty)
            line_total_qty+=line_datas[n].qty
            line_total_pallets+=line_datas[n].pallets
            // 单元格增加padding和字体大小控制
            content += "<tr style='background:#fff;border-bottom:solid 1px #000000; font-size:14px;'>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].reservoir_area +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].new_ac_set +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].lot_no +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].gpi +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+line_datas[n].product_name+"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].power +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].qty +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].free_qty +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].region +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].busbar +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].color +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].current_grading +"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].pcs_source+"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].pallets+"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].sp__salesman_responsible_area+"</td>"
            content += "<td style='border:0.5px solid #000000; padding:8px 12px;'>"+ line_datas[n].sp__saler+"</td></tr>";
        }
        content = content + "</table>"
        //根据正文表格和附件表格添加附件
        var file_return2 = common.tm_construction_of_send_email_attachments($,list,line_datas);
        var document = new Document(file_return2.filename,file_return2.outstream.toByteArray(), "application/vnd.ms-excel");
        var code1 = $.documentService.save(document)
        file_list.add(code1)

    }

    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    if(order_type.indexOf("国际")==0){
        //国际邮件收件人
        //1.根据运单物流工作组发送邮件
        var region_list=common.arrayList()
        list.forEach(function (item){
           work_group_list.add(item.log_work_group)
            if(!common.isNullOrEmpty(item.region)){
                region_list.add(item.region)
            }
            update_status_shipment_id_list.add(item.id)
        })
        if(work_group_list.size()>0){
            var work_group_list1=common.arrayList()
            work_group_list.forEach(function (log_work_group) {
                work_group_list1.add(log_work_group)
            })
            var work_group_emails = $.queryService.select("md_organization_with_user_query").isNull("user__expiration_time").in("working_group_sub_name",work_group_list1).findAll();
            if(work_group_emails.size()>0){
                work_group_emails.forEach(function (work_email){
                    emailList.add(work_email.user__email);
                })
            }
        }
        //2.仓库/质量/账务：根据wms基地对应的基础数据获取邮箱,常州基地需要发给安保固定邮箱
        if(reservior_area_id_set.size()>0){
            var reservior_area_id_list=common.arrayList()
            reservior_area_id_set.forEach(function (reser){
                reservior_area_id_list.add(reser)
            })
            var reservoir_area_list=$.queryService.select("md_location").in("id",reservior_area_id_list).findAll()
            if(reservoir_area_list.size()>0){
                //根据库区编码查询对应的仓库
                var warehouse_code_list=common.arrayList()
                reservoir_area_list.forEach(function (reservoir_area){
                    warehouse_code_list.add(reservoir_area.warehouse_code)
                })
                var base_code_list=common.arrayList()
                var warehouse_list=$.queryService.select("md_location").in("code",warehouse_code_list).findAll()
                if(warehouse_list.size()>0){
                    //根据仓库查找对应的基地
                    warehouse_list.forEach(function (warehouse){
                        base_code_list.add(warehouse.warehouse_code)
                    })
                    if(base_code_list.size()>0){
                        var base_list=$.queryService.select("md_location_with_contact_query").eq("type","base").in("code",base_code_list).findAll("contact__email","name")
                        logmsg("====查询到的基地数据为"+common.toJson(base_list))
                        if(base_list.size()>0){
                            base_list.forEach(function (base){
                                emailList.add(base.contact__email)
                                if(base.name=='常州'){
                                    //常州基地需要发给安保固定邮箱
                                    var changzhou_emails=$.queryService.select("md_base_data").eq("query_type","常州安保邮箱").findAll()
                                    if(changzhou_emails.size()>0){
                                        emailList.add(changzhou_emails[0].des)
                                    }
                                }
                            })
                        }
                    }
                }
            }
        }
        //3.按照区域固定邮箱(实际发货区域)
        if(region_list.size()>0){
            var region_emails=$.queryService.select("md_base_data").eq("query_type","国际运营收件人").in("sou1",region_list).findAll()
            if(region_emails.size()>0){
                region_emails.forEach(function (region){
                    emailList.add(region.des)
                })
            }
        }
        logmsg("===国际查到的邮箱为"+emailList)
    }else{
        //国内邮件收件人
        //1.国内物流运输、中国区售中和售后
        var inland_emails=$.queryService.select("md_base_data").in("query_type","国内物流运输,中国区售中和售后").findAll()
        logmsg("=======查到的国内固定邮件为"+inland_emails)
        if(inland_emails.size()>0){
            inland_emails.forEach(function (email){
                emailList.add(email.des)
            })
        }
        //2.根据销售类型取值
        if(is_utility_flag){
            //查找直销邮件
           var utility_list=$.queryService.select("md_base_data").eq("query_type","中国区MU直销运营").findAll()
           if(utility_list.size()>0){
               utility_list.forEach(function (utility){
                    emailList.add(utility.des)
                })
           }
        }
        if(is_distribution_flag && !is_rma_flag){
            //查找直销邮件
            var ditribution_list=$.queryService.select("md_base_data").eq("query_type","中国区MU分销运营").findAll()
            if(ditribution_list.size()>0){
                ditribution_list.forEach(function (distribution){
                    emailList.add(distribution.des)
                })
            }
        }
        //RMA业务添加
        if(is_rma_flag){
            //查找直销邮件
            var rma_list=$.queryService.select("md_base_data").eq("query_type","中国区RMA业务").findAll()
            if(rma_list.size()>0){
                rma_list.forEach(function (rma){
                    emailList.add(rma.des)
                })
            }
        }else{
            var inland_support_emails=$.queryService.select("md_base_data").in("query_type","中国区运营支持").findAll()
            logmsg("=======查到的国内中国区运营支持固定邮件为"+inland_support_emails)
            if(inland_support_emails.size()>0){
                inland_support_emails.forEach(function (email){
                    emailList.add(email.des)
                })
            }
        }
        //3.根据库区查找基地邮箱
        if(reservior_area_id_set.size()>0){
            var reservior_area_id_list=common.arrayList()
            var reservior_area_name_list=common.arrayList()
            reservior_area_id_set.forEach(function (reser){
                reservior_area_id_list.add(reser)
            })
            reservior_area_name_set.forEach(function (reser){
                reservior_area_name_list.add(reser)
            })
            var reservoir_area_list=$.queryService.select("md_location").in("id",reservior_area_id_list).findAll()
            if(reservoir_area_list.size()>0){
                //根据库区编码查询对应的仓库
                var warehouse_code_list=common.arrayList()
                reservoir_area_list.forEach(function (reservoir_area){
                    warehouse_code_list.add(reservoir_area.warehouse_code)
                })
                var base_code_list=common.arrayList()
                var warehouse_list=$.queryService.select("md_location").in("code",warehouse_code_list).findAll()
                if(warehouse_list.size()>0){
                    var warehouse_code_list=common.arrayList()
                    //根据仓库查找对应的基地
                    warehouse_list.forEach(function (warehouse){
                        base_code_list.add(warehouse.warehouse_code)
                        warehouse_code_list.add(warehouse.name)
                    })
                    if(base_code_list.size()>0){
                        var base_list=$.queryService.select("md_location_with_contact_query").eq("type","base").in("code",base_code_list).findAll("contact__email")
                        logmsg("====查询到的基地数据为"+common.toJson(base_list))
                        if(base_list.size()>0){
                            base_list.forEach(function (base){
                                emailList.add(base.contact__email)
                            })
                        }else{
                            throw "根据仓库"+warehouse_code_list+"未找到对应的基地数据,请先维护基地数据再操作"
                        }
                    }
                }else{
                    throw "根据库区"+reservior_area_name_list+"未找到对应的基地数据,请先维护基地数据再操作"
                }
            }
        }else{
            throw '该提单'+key+'未找到有效的明细或库区为空,请检查'
        }
        //4.给承运商发送邮箱
        if(carrier_id_list.size()>0){
            var send = common.get_preference($,'send_warehouse_to_ser', false)
            logmsg("====是否发送"+send)
            if(send){
                var contact_list=$.queryService.select("md_contact_with_carrier").in("party__id",carrier_id_list).findAll()
                logmsg("====承运商邮箱列表为"+common.toJson(contact_list))
                if (contact_list.size()>0) {
                    contact_list.forEach(function (contact){
                        emailList.add(contact.email)
                    })
                }
            }
        }
        //5.给销售员发送邮箱
        if(saler_set_list.size()>0){
            //查询销售员对应的邮箱
            var saler_arraylist=common.arrayList()
            saler_set_list.forEach(function (saler){
                var servprov_email_list = saler.split(',');
                for (var m = 0; m < servprov_email_list.length; m++) {
                    if (!common.isNullOrEmpty(servprov_email_list[m]) && servprov_email_list[m]!='null'){
                        saler_arraylist.add(servprov_email_list[m])
                    }
                }
                //saler_arraylist.add(saler)
            })
            var saler_emails=$.queryService.select("md_base_data").eq("query_type","CMBU_INLAND_SALER_EMAIL").in("sou1",saler_arraylist).isNull("is_active").findAll()
            logmsg("=======查到的销售员邮件为"+saler_emails)
            if(saler_emails.size()>0){
                saler_emails.forEach(function (email){
                    emailList.add(email.des)
                })
            }
        }
        //6.给调拨发货通知创建人发邮件
        if(scp_shipping_advice_line_id_set.size()>0){
            var scp_shipping_advice_line_id=common.arrayList()
            scp_shipping_advice_line_id_set.forEach(function (reser){
                scp_shipping_advice_line_id.add(reser)
            })
            var scp_lines=$.queryService.select("tm_scp_shipping_advice_line").in("id",scp_shipping_advice_line_id).isNotNull("order_base_line_id").findAll("shipping_advice_id")
            if(scp_lines.size()>0){
                //调拨发货通知,邮箱发给发货通知创建人
                var scp_shipping_advice_id=common.arrayList()
                scp_lines.forEach(function (scp){
                    scp_shipping_advice_id.add(scp.shipping_advice_id)
                })
                var heads_users=$.queryService.select("tm_scp_shipping_advice").in("id",scp_shipping_advice_id).findAll("insert_user")
                var insert_user_gids=common.arrayList()
                heads_users.forEach(function (header){
                    insert_user_gids.add(header.insert_user)
                })
                var userData = $.queryService.select("user").in("user_gid", insert_user_gids).findAll("email");
                userData.forEach(function (uer){
                    if(!common.isNullOrEmpty(uer.email)){
                        emailList.add(uer.email)
                    }
                })
            }
        }
           }

    logmsg("emailList=========="+emailList);
    var emailFinalList = common.getFinalEmailList(emailList);
    logmsg("emailFinalList=========="+emailFinalList);
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type","发送仓库邮件")
    email_log_map.put("email_from","mail.trinasolar.com")
    email_log_map.put("email_to",emailFinalList)
    email_log_map.put("email_title",title)
    email_log_map.put("email_text",content)
    email_log_map.put("insert_user",$.userName)
    $.queryService.insert("tm_email_log",email_log_map);
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
        //测试环境
        var email_list=common.arrayList()
        email_list.add('719603766@qq.com')
        messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }else{
        //生产
        messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }
    if(update_status_shipment_id_list.size()>0){
       if(status=='新建'){
           //最后更新推送标识
           $.queryService.createUpdate("tm_shipment").in("id",update_status_shipment_id_list)
               .set("send_warehouse_email","1")
               .set("send_warehouse_user",$.userName)
               .set("send_warehouse_time",common.now())
               .update()
       }else if(status=='取消'){
           //取消状态
           $.queryService.createUpdate("tm_shipment").in("id",update_status_shipment_id_list)
               .set("send_warehouse_email","0")
               .set("send_warehouse_user",null)
               .set("send_warehouse_time",null)
               .update()
       }

    }

}


common.getDateFromTimeZone = function(dateStr, timeZone){
  logmsg("============dateStr============" + dateStr);
  logmsg("============timeZone============" + timeZone);
  var dateTimeZone8 = new Date(dateStr);
  logmsg("============dateTimeZone8============" + dateTimeZone8);
  return common.getNewDayToDayStrForInsert(new Date(dateTimeZone8.getTime() + 8*1000*60*60 - timeZone*1000*60*60))
}


//获取当前用户名actions
actions.getHomeUserName = function($,namespace, request, response) {
    var header = common.hashMap();//头
    logmsg("============$.userName============" + $.userName);
    header.put("home_user_name",$.userName);
    logmsg("============header============" + header);
  //查询参数返回给页面
    response.code = "dataset";
    response.data = {
        name: "home_dataset",
        value: header
    };
}
//储能运单给起始地联系人发邮件
common.sp_send_email_to_source_location = function($,list,status){

    var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
    // 1、构造excel数据
    var shipment_id_list=common.arrayList()
    var title="装车计划-["+list[0].source_location_name+"]("+status+")"
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
        title=="装车计划-["+list[0].source_location_name+"]("+status+")"+"(测试)"+"<br>"
    }
    var shipment_id_list=common.arrayList()
    // 2.2、正文
    var content="您好，您有以下装车计划需要发运，请及时处理："
    content= "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>序号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>项目名称</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>运单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>货物名称</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>客户名称</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>始发地</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的地</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>车牌号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>车型</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>司机姓名</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>联系电话</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>身份证</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>备注</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>预计提货时间</th></tr>"
    for (var n = 0; n < list.length; n++) {
        list[n].index=n+1
        list[n].project_name=common.isNullOrEmpty(list[n].project_name)?"":(common.isNullOrEmpty(list[n].project_code)?"":list[n].project_code)
        list[n].item_goods=common.isNullOrEmpty(list[n].line_product_name)?"":list[n].line_product_name
        list[n].customer_name=common.isNullOrEmpty(list[n].customer_name)?"":list[n].customer_name
        list[n].source_location_name=common.isNullOrEmpty(list[n].source_location_name)?"":list[n].source_location_name
        list[n].dest_location_name=common.isNullOrEmpty(list[n].dest_location_name)?"":list[n].dest_location_name
        list[n].truck_no=common.isNullOrEmpty(list[n].truck_no)?"":list[n].truck_no
        list[n].equipment=common.isNullOrEmpty(list[n].equipment)?"":list[n].equipment
        list[n].driver_name=common.isNullOrEmpty(list[n].driver_name)?"":list[n].driver_name
        list[n].driver_tel=common.isNullOrEmpty(list[n].driver_tel)?"":list[n].driver_tel
        var drivers = $.queryService.select("md_all_driver_query").eq("name",list[n].driver_name).eq("tel",list[n].driver_tel).findAll();
        if(drivers.size()>0){
            list[n].id_card=common.isNullOrEmpty(drivers[0].id_card)?"":drivers[0].id_card
        }
        list[n].order_remark=common.isNullOrEmpty(list[n].order_remark)?"":list[n].order_remark
        list[n].local_etd=common.isNullOrEmpty(list[n].local_etd)?"":common.formatDateTime(list[n].local_etd, 'yyyy-MM-dd')
        shipment_id_list.add(list[n].id)
        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000'>"+ list[n].index +"</td><td style='border:0.5px solid #000000'>"+ list[n].project_name +"</td><td style='border:0.5px solid #000000'>"+ list[n].shipment_no +"</td><td style='border:0.5px solid #000000'>"+ list[n].item_goods +"</td><td style='border:0.5px solid #000000'>"+list[n].customer_name+"</td><td style='border:0.5px solid #000000'>"+ list[n].source_location_name +"</td><td style='border:0.5px solid #000000'>"+ list[n].dest_location_name +"</td><td style='border:0.5px solid #000000'>"+ list[n].truck_no +"</td><td style='border:0.5px solid #000000'>"+ list[n].equipment +"</td><td style='border:0.5px solid #000000'>"+ list[n].driver_name +"</td><td style='border:0.5px solid #000000'>"+ list[n].driver_tel +"</td><td style='border:0.5px solid #000000'>"+ list[n].id_card +"</td><td style='border:0.5px solid #000000'>"+ list[n].order_remark+"</td><td style='border:0.5px solid #000000'>"+ list[n].local_etd+"</td></tr>";
    }
    content = content + "</table>"
    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表

    var contacts = $.queryService.select("md_location_with_contact_query").eq("id",list[0].source_location_id).findAll();
    if(contacts.size()>0){
        contacts.forEach(function (contact){
            emailList.add(contact.contact__email)
        })
        logmsg("emailList=========="+emailList);
        var emailFinalList = common.getFinalEmailList(emailList);

        //记录邮件发送日志
        var email_log_map=common.hashMap()
        email_log_map.put("email_type","储能装车计划邮件")
        email_log_map.put("email_from","mail.trinasolar.com")
        email_log_map.put("email_to",emailFinalList)
        email_log_map.put("email_title",title)
        email_log_map.put("email_text",content)
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("tm_email_log",email_log_map);
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
            //测试环境
            var email_list=common.arrayList()
            email_list.add('719603766@qq.com')
            email_list.add('dade.dong@logwirecloud.com')
            messageEmailService.send(title, content,email_list, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }else{
            //生产
            messageEmailService.send(title, content,emailFinalList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }
        if(status=='新增'){
            //更新装车计划邮件标识
            $.queryService.createUpdate("tm_shipment").in("id",shipment_id_list).set("send_zc_email","1").update()
        }
    }else{
        logmsg("====没查到联系人邮箱"+list[0].shipment_no)
    }

}
//触发报关接口的公共方法
common.bulidBlInformationSync=function ($,ob_list){
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    ob_list.forEach(function (row){
        if(row.execute_bu && row.execute_bu=='CMBU'){
            var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",row.id).findAll()
            adapterProtocolService.outputs(null, "blInformationSync", ob_lines);
        }

    })
}
//国内组件-给承运商发送订单信息让他们自己调度
common.or_send_email_to_carrier=function ($,list){
    //承运商邮件
    var serv_attribute4=""
    var email_list=common.arrayList()
    var carrier_email_list=$.queryService.select("md_contact_with_carrier").eq("party__id",list[0].carrier_id).findAll()
    if (carrier_email_list.length){
        carrier_email_list.forEach(function (carrier_email){
            serv_attribute4+=carrier_email.email+","
        })
    }
    if (!common.isNullOrEmpty(serv_attribute4)) {
        var servprov_email_list = serv_attribute4.split(',');
        for (var m = 0; m < servprov_email_list.length; m++) {
            logmsg("servprov_email_list[m]=========="+servprov_email_list[m]);
            if (common.checkSpecialStr(servprov_email_list[m].toString())) {
                throw '承运商['+ list[0].carrier +']维护的邮箱数据['+servprov_email_list[m]+']存在特殊字符，请重新维护'
            }
            if (!common.isNullOrEmpty(servprov_email_list[m]) && servprov_email_list[m]!='null'){
                logmsg("===要添加承运商邮箱为"+servprov_email_list[m])
                email_list.add(servprov_email_list[m])
            }
        }
    }
    //订单创建人邮件
    var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
    var title="待配载订单-["+list[0].carrier+"]("+list[0].bl_no+")"
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
        title="待配载订单-["+list[0].carrier+"]("+list[0].bl_no+")"+"(测试)"+"<br>"
    }
    var or_id_list=common.arrayList()
    // 2.2、正文
    var content="您好，您有以下单据需要配载，请及时处理："
    content+= "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>订单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>委托书号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>客户</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>要求提货时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>PI</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提货地</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的地</th></tr>"
    for (var n = 0; n < list.length; n++) {
        list[n].customer_name=common.isNullOrEmpty(list[n].customer_name)?"":list[n].customer_name
        list[n].bl_no=common.isNullOrEmpty(list[n].bl_no)?"":list[n].bl_no
        list[n].early_pickup_date=common.isNullOrEmpty(list[n].early_pickup_date)?"":common.formatDateTime(list[n].early_pickup_date, 'yyyy-MM-dd')
        or_id_list.add(list[n].id)
        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000'>"+ list[n].order_no +"</td><td style='border:0.5px solid #000000'>"+ list[n].bl_no +"</td><td style='border:0.5px solid #000000'>"+ list[n].customer_name +"</td><td style='border:0.5px solid #000000'>"+ list[n].early_pickup_date +"</td><td style='border:0.5px solid #000000'>"+ list[n].pi_no +"</td><td style='border:0.5px solid #000000'>"+ list[n].source_location_name +"</td><td style='border:0.5px solid #000000'>"+ list[n].dest_location_name +"</td></tr>";

    }
    content = content + "</table>"
    //创建人邮箱
    var user_email_list=$.queryService.select("user").eq("user_gid",$.userName).findAll("email")
    user_email_list.forEach(function (email) {
        if(!common.isNullOrEmpty(email)){
            email_list.add(email.email)
        }
    })
    var emailFinalList = common.getFinalEmailList(email_list);
    logmsg("====最终发送的邮件列表为"+emailFinalList)
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type","按托发送承运商邮件")
    email_log_map.put("email_from","mail.trinasolar.com")
    email_log_map.put("email_to",emailFinalList)
    email_log_map.put("email_title",title)
    email_log_map.put("email_text",content)
    email_log_map.put("insert_user",$.userName)
    $.queryService.insert("tm_email_log",email_log_map);
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
        //测试环境
        var email_list=common.arrayList()
        email_list.add('719603766@qq.com')
        email_list.add('dade.dong@logwirecloud.com')
        messageEmailService.send(title, content,email_list, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }else{
        //生产
        messageEmailService.send(title, content,emailFinalList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }
    $.queryService.createUpdate("tm_order_release").in("id",or_id_list).set("send_carrier","1").update()

}
/*国内发送邮件带附件*/
common.tm_construction_of_send_email_attachments = function($,list,line_datas){
    // 1、构造填入数据
    //list 勾选的运单数据
    //line_datas 委托书号下所有运单明细
    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('运单信息'); //创建sheet页
    sheet1.setColumnWidth(0, 18*256);  //列宽
    sheet1.setColumnWidth(1, 32*256);  //列宽
    sheet1.setColumnWidth(2, 16*256);  //列宽
    sheet1.setColumnWidth(3, 16*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(4, 16*256);  //列宽
    sheet1.setColumnWidth(5, 16*256);  //列宽
    sheet1.setColumnWidth(6, 16*256);  //列宽
    sheet1.setColumnWidth(7, 16*256);  //列宽
    sheet1.setColumnWidth(8, 16*256);  //列宽
    sheet1.setColumnWidth(9, 16*256);  //列宽
    sheet1.setColumnWidth(10, 32*256);  //列宽
    sheet1.setColumnWidth(11, 32*256);  //列宽
    sheet1.setColumnWidth(12, 32*256);  //列宽
    sheet1.setColumnWidth(13, 36*256);  //列宽
    sheet1.setColumnWidth(14, 32*256);  //列宽
    sheet1.setColumnWidth(15, 32*256);  //列宽

    var sheet2= workbook.createSheet('提单下明细信息'); //创建sheet页
    sheet2.setColumnWidth(0, 18*256);  //列宽
    sheet2.setColumnWidth(1, 32*256);  //列宽
    sheet2.setColumnWidth(2, 16*256);  //列宽
    sheet2.setColumnWidth(3, 16*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet2.setColumnWidth(4, 16*256);  //列宽
    sheet2.setColumnWidth(5, 16*256);  //列宽
    sheet2.setColumnWidth(6, 16*256);  //列宽
    sheet2.setColumnWidth(7, 16*256);  //列宽
    sheet2.setColumnWidth(8, 16*256);  //列宽
    sheet2.setColumnWidth(9, 16*256);  //列宽
    sheet2.setColumnWidth(10, 32*256);  //列宽
    sheet2.setColumnWidth(11, 32*256);  //列宽
    sheet2.setColumnWidth(12, 32*256);  //列宽
    sheet2.setColumnWidth(13, 36*256);  //列宽
    sheet2.setColumnWidth(14, 32*256);  //列宽
    sheet2.setColumnWidth(15, 32*256);  //列宽

    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据订单类型
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["要求提货时间","运单号","车型","车牌号","司机姓名/驾驶证号","手机号","单车托数","单车片数","型号","功率","电流档位","仓库","客户","OPI_NO","其他备注","车次数"];
    var value_title_list = ["early_pickup_date","shipment_no","equipment","truck_no","driver_name","driver_tel","pallets","qty","line_product_name","single_power","current_grading","warehouse_remark","customer_name","pi_no","term_location_text","final_index"];
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
        var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
        row0_cell.setCellStyle(cell0Style2);
        row0_cell.setCellValue(cell0Value);
        cell0Value_count++;
    })
    // b、数据行
    var rowNum = 1;
    for (var i = 0; i < list.length; i++) {
        // 创建数据行对象
        var rown = sheet1.createRow(rowNum);
        var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
        // 根据顺序设置style及填写数据
        for (var k = 0; k < value_title_list.length; k++) {
            var rown_cellk = rown.createCell(k);
            cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
            rown_cellk.setCellStyle(cellStyle);
            logmsg("=======value_title_list[k]========" + value_title_list[k])
            var value = common.isNullOrEmpty(list[i].get(value_title_list[k])) ? '' : list[i].get(value_title_list[k]).toString();
            logmsg("==========value=========" + value)
            rown_cellk.setCellValue(value);
        }
        rowNum++;
    }

    var row2 = sheet2.createRow(0);  //第一行
    var cell2Value_list = ["库区","账套","Lot No.","Customer PI No.","Type","Power","Qty","免费件数","实际发货区域","busbar","color","电流分档","片源","托数","Sub Region","销售员"];
    var value2_title_list = ["reservoir_area","new_ac_set","lot_no","gpi","product_name","power","qty","free_qty","region","busbar","color","current_grading","pcs_source","pallets","sp__salesman_responsible_area","sp__saler"];
    var cell2Value_count = 0;
    cell2Value_list.forEach(function(cell0Value){
        var row2_cell = row2.createCell(cell2Value_count);  //第一行-列
        row2_cell.setCellStyle(cell0Style2);
        row2_cell.setCellValue(cell0Value);
        cell2Value_count++;
    })
    // b、数据行
    rowNum = 1;
    for (var i = 0; i < line_datas.length; i++) {
        // 创建数据行对象
        var rown = sheet2.createRow(rowNum);
        var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
        // 根据顺序设置style及填写数据
        for (var k = 0; k < value2_title_list.length; k++) {
            var rown_cellk = rown.createCell(k);
            cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
            rown_cellk.setCellStyle(cellStyle);
            logmsg("=======value_title_list[k]========" + value2_title_list[k])
            var value = common.isNullOrEmpty(line_datas[i].get(value2_title_list[k])) ? '' : line_datas[i].get(value2_title_list[k]).toString();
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
    file_return.put("filename","提单附件.xls");
    file_return.put("outstream",outstream);
    return file_return;
}
//匹配批次号公共方法
common.match_shipment_batch=function ($,list){
    var send_count=0
    if(list[0].order_type.indexOf("国内")>=0){
        //国内的才需要匹配
        var bl_no=list[0].bl_no
        var insert_list=common.arrayList()
        var shipment_batchs = $.queryService.select("tm_shipment_batch").eq("bl_no",bl_no).orderBy("index", "DESC").findAll();
        var total= $.queryService.select("tm_shipment").eq("bl_no",bl_no).count();
        if(shipment_batchs.size()<=0){
            //还没有记录过批次号
            for (var i = 0; i < list.length; i++) {
                var insert_map=common.hashMap()
                insert_map.put("bl_no",bl_no)
                insert_map.put("shipment_no",list[i].shipment_no)
                insert_map.put("index",i+1)
                insert_map.put("total",total)
                insert_list.add(insert_map)
                list[i].index=i+1
                list[i].total=total
            }
        }else{
            //已经有该提单号下的运单
            var max_index=shipment_batchs[0].index
            for (var i = 0; i < list.length; i++) {
                var flag=false
                for (var j = 0; j < shipment_batchs.length; j++) {
                    if(shipment_batchs[j].shipment_no==list[i].shipment_no){
                        //存在该运单的序号,直接使用
                        list[i].index=shipment_batchs[j].index
                        list[i].total=total
                        flag=true
                    }
                }
                if(!flag){
                    //不存在该运单的序号,新增记录并使用
                    var insert_map=common.hashMap()
                    insert_map.put("bl_no",bl_no)
                    insert_map.put("shipment_no",list[i].shipment_no)
                    max_index=max_index+1
                    insert_map.put("index",max_index)
                    insert_map.put("total",total)
                    insert_list.add(insert_map)
                    list[i].index=max_index
                    list[i].total=total
                }

            }
        }
        if(insert_list.size()>0){
            logmsg("要新增的批次号为"+common.toJson(insert_list))
            $.queryService.batchInsert("tm_shipment_batch",insert_list);
        }
        //提单号发送次数加一
        shipment_batchs = $.queryService.select("tm_shipment_batch").eq("bl_no",bl_no).orderBy("index", "DESC").findAll();
        if(shipment_batchs.size()>0){
            shipment_batchs.forEach(function (sb){
                sb.send_count=sb.send_count+1
                send_count=sb.send_count
            })
            $.queryService.batchUpdate("tm_shipment_batch",shipment_batchs,"send_count")
        }
    }
    return send_count
}


//费率过期邮件提醒
common.push_email_to_log = function($,execute_bu,order_type){
    var logwireHost = common.get_preference($,'LogwireHost', '');
    var target_role="DEFAULT."+execute_bu+"_INLAND_LOGISTICS"
    var select_Sql="select rate_mark,rate_geo_desc,expiration_date,source_location_name,dest_location_name FROM tri_tm_basic_rate WHERE EXPIRATION_DATE is not null and EXPIRATION_DATE > SYSDATE AND EXPIRATION_DATE <= SYSDATE + 14 and execute_bu='"+execute_bu+"' and rate_name='国内陆运费率'";
    if(order_type=='国际'){
        select_Sql="select rate_mark,rate_geo_desc,expiration_date,source_location_name,dest_location_name,port_of_source_location_name,port_of_dest_location_name FROM tri_tm_basic_rate WHERE EXPIRATION_DATE is not null and EXPIRATION_DATE > SYSDATE AND EXPIRATION_DATE <= SYSDATE + 14 and execute_bu='"+execute_bu+"' and rate_name in ('国际拖车费率','国际运费(海、陆、空)','国际目的港费用')";
        target_role="DEFAULT."+execute_bu+"_OVERSEA_LOGISTICS"
    }
    logmsg("============select_sql=============" + select_Sql)
    var data = $.queryService.jdbcTemplate.queryForList(select_Sql);
    logmsg("============查到的结果为=============" + common.toJson(data))
    if(data.length>0){
        // 2、构造邮件
        // 2.1、标题
        var title='费率失效提醒邮件['+execute_bu+']('+order_type+")"
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
            title='费率失效提醒邮件['+execute_bu+']('+order_type+")"+"(测试)"
        }
        // 2.2、正文
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>有以下即将失效费率,具体信息如下：</h4>"

        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>费率标识</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>标号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>失效日期</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>起始地</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的地</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>起运港</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的港</th></tr>"
        for (var k = 0; k < data.length; k++) {
            data[k].rate_mark = common.isNullOrEmpty(data[k].rate_mark) ? '' : data[k].rate_mark;
            data[k].rate_geo_desc = common.isNullOrEmpty(data[k].rate_geo_desc) ? '' : data[k].rate_geo_desc;
            data[k].source_location_name = common.isNullOrEmpty(data[k].source_location_name) ? '' : data[k].source_location_name;
            data[k].dest_location_name = common.isNullOrEmpty(data[k].dest_location_name) ? '' : data[k].dest_location_name;
            data[k].port_of_source_location_name = common.isNullOrEmpty(data[k].port_of_source_location_name) ? '' : data[k].port_of_source_location_name;
            data[k].port_of_dest_location_name = common.isNullOrEmpty(data[k].port_of_dest_location_name) ? '' : data[k].port_of_dest_location_name;
            data[k].expiration_date = common.isNullOrEmpty(data[k].expiration_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].expiration_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].rate_mark +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].rate_geo_desc +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].expiration_date +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].source_location_name +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].dest_location_name +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].port_of_source_location_name +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[k].port_of_dest_location_name +"</td></tr>";
        }
        content = content + "</table>"
        content = content + "<h5>谢谢！</h5></body></html>"
        // 2.3、邮箱列表
        var emailList = common.arrayList();//接收邮箱列表
        var userData = $.queryService.select("tm_user_all_role_query").isNull("expiration_time").findAll();
        userData.forEach(function (user){
            if(user.default_role_gid==target_role || user.grt__role_gid==target_role){
                if(!common.isNullOrEmpty(user.email)){
                    emailList.add(user.email)
                }
            }
        })
        logmsg("最后的emailList=========="+emailList);
        var emailFinalList = common.getFinalEmailList(emailList);
        //获取附件
        var file_name="即将失效费率列表.xls"
        var file_return2 = common.tm_construction_of_expiration_rate($,data,file_name);
        var file_list=common.arrayList()
        var document = new Document(file_return2.filename,file_return2.outstream.toByteArray(), "application/vnd.ms-excel");
        var code1 = $.documentService.save(document)
        file_list.add(code1)

        //记录邮件发送日志
        var email_log_map=common.hashMap()
        email_log_map.put("email_type",'即将失效费率邮件')
        email_log_map.put("email_from","mail.trinasolar.com")
        email_log_map.put("email_to",emailFinalList)
        email_log_map.put("email_title",title)
        email_log_map.put("email_text",content)
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("tm_email_log",email_log_map);
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0  || common.isNullOrEmpty(logwireHost)) {
            //测试环境
            var email_list=common.arrayList()
            email_list.add('dade.dong@greaconsulting.com')
            email_list.add('719603766@qq.com')
            messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }else{
            //生产
            messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }
    }

}
/*即将失效费率附件*/
common.tm_construction_of_expiration_rate = function($,data,file_name){
    // 1、构造填入数据

    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('即将失效费率'); //创建sheet页
    sheet1.setColumnWidth(0, 18*256);  //列宽
    sheet1.setColumnWidth(1, 32*256);  //列宽
    sheet1.setColumnWidth(2, 16*256);  //列宽
    sheet1.setColumnWidth(3, 16*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(4, 16*256);  //列宽
    sheet1.setColumnWidth(5, 16*256);  //列宽
    sheet1.setColumnWidth(6, 16*256);  //列宽


    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据订单类型
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["费率标识","标号","失效时间","起运地","目的地","起始港","目的港"];
    var value_title_list = ["rate_mark","rate_geo_desc","expiration_date","source_location_name","dest_location_name","port_of_source_location_name","port_of_dest_location_name"];
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
        var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
        row0_cell.setCellStyle(cell0Style2);
        row0_cell.setCellValue(cell0Value);
        cell0Value_count++;
    })
    // b、数据行
    var rowNum = 1;
    for (var i = 0; i < data.length; i++) {
        // 创建数据行对象
        var rown = sheet1.createRow(rowNum);
        var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
        // 根据顺序设置style及填写数据
        for (var k = 0; k < value_title_list.length; k++) {
            var rown_cellk = rown.createCell(k);
            cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
            rown_cellk.setCellStyle(cellStyle);
            logmsg("=======value_title_list[k]========" + value_title_list[k])
            logmsg("==========data[i]=========" + data[i])
            logmsg("==========data[i].get(value_title_list[k])=======" + data[i].get(value_title_list[k]))
            var value = common.isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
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
    file_return.put("filename",file_name);
    file_return.put("outstream",outstream);
    return file_return;
}

//自定义excel设置单元格样式公共方法
common.createCellStyleCommonFun=function(workbook,is_bold,backgroundColor,fontColor,frame_left,frame_top,frame_right,frame_bottom,fontName,fontHeight) {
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
  }else if (backgroundColor == 'light_blue') {
    style.setFillForegroundColor(IndexedColors.LIGHT_BLUE.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'blue') {
    style.setFillForegroundColor(IndexedColors.BLUE.getIndex());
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
  }else if (backgroundColor == 'red') {
    style.setFillForegroundColor(IndexedColors.RED.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'green') {
    style.setFillForegroundColor(IndexedColors.GREEN.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'lime') {
    style.setFillForegroundColor(IndexedColors.LIME.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'light_green') {
    style.setFillForegroundColor(IndexedColors.LIGHT_GREEN.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'aqua') {
    style.setFillForegroundColor(IndexedColors.AQUA.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'sea_green') {
    style.setFillForegroundColor(IndexedColors.SEA_GREEN.getIndex());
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
  if (fontColor == 'red') {
    font.setColor(IndexedColors.RED.getIndex());
  }else if (fontColor == 'white') {
    font.setColor(IndexedColors.WHITE.getIndex());
  }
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


//未上传回单提醒邮件推送
common.pod_not_upload_email_to_carrier = function($,execute_bu,order_type){
    var logwireHost = common.get_preference($,'LogwireHost', '');
    var select_Sql="SELECT ttlp.pod_no,ttlp.SHIPMENT_NO,tts.carrier,tts.carrier_id,tts.TRUCK_NO,ttlp.SOURCE_LOCATION_NAME,ttlp.DEST_LOCATION_NAME FROM TRI_TM_LW_POD ttlp JOIN TRI_TM_SHIPMENT tts ON ttlp.SHIPMENT_ID =tts.id WHERE tts.INSERT_DATE >=SYSDATE -180 AND tts.INSERT_DATE <SYSDATE AND ttlp.pod_status='unuploaded' AND ttlp.EXECUTE_BU ='CMBU' AND tts.ORDER_TYPE LIKE '国内%'";
    logmsg("============select_sql=============" + select_Sql)
    var list = $.queryService.jdbcTemplate.queryForList(select_Sql);
    logmsg("============查到的结果为=============" + common.toJson(list))
    var carrier_map = list.stream().collect(Collectors.groupingBy(function (row) {
        return row.carrier_id==null?"":row.carrier_id
    }));
    //按照承运商分组
    carrier_map.forEach(function (key,data){
        // 2、构造邮件
        // 2.1、标题
        var title='未及时上传回单提醒邮件('+order_type+")("+data[0].carrier+")"
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
            title='未及时上传回单提醒邮件('+order_type+"))"+data[0].carrier+")"+"(测试)"
        }
        // 2.2、正文
        var content = "<html><meta http-equiv='Content-Type' content='text/html; charset=utf-8' /><body><h4>有以下回单还未进行回单上传,请检查,具体信息如下：</h4>";

        // 表格样式优化：使用CSS类统一设置，减少重复代码
        content += "<style>" +
            ".data-table { border-collapse: collapse; }" +
            ".data-table th, .data-table td { border: 0.5px solid #000000; word-break: keep-all; word-wrap: break-word; white-space: nowrap; }" +
            ".data-table th { background: #FFFF00; }" +
            ".data-table tr { background: #fff; border-bottom: solid 1px #000000; }" +
            "</style>";

        // 表格标签优化：修正border属性写法
        content += "<table class='data-table'>" +
            "<tr>" +
            "<th>回单号</th>" +
            "<th>运单号</th>" +
            "<th>承运商</th>" +
            "<th>车牌号</th>" +
            "<th>起始地</th>" +
            "<th>目的地</th>" +
            "</tr>";

        for (var k = 0; k < data.length; k++) {
            // 统一变量大小写（TRUCK_NO保持大写）
            data[k].pod_no = common.isNullOrEmpty(data[k].pod_no) ? '' : data[k].pod_no;
            data[k].SHIPMENT_NO = common.isNullOrEmpty(data[k].SHIPMENT_NO) ? '' : data[k].SHIPMENT_NO;
            data[k].source_location_name = common.isNullOrEmpty(data[k].source_location_name) ? '' : data[k].source_location_name;
            data[k].dest_location_name = common.isNullOrEmpty(data[k].dest_location_name) ? '' : data[k].dest_location_name;
            data[k].carrier = common.isNullOrEmpty(data[k].carrier) ? '' : data[k].carrier;
            data[k].TRUCK_NO = common.isNullOrEmpty(data[k].TRUCK_NO) ? '' : data[k].TRUCK_NO; // 保持变量大写

            // 修复tr闭合标签错误
            content += "<tr>" +
                "<td>" + data[k].pod_no + "</td>" +
                "<td>" + data[k].SHIPMENT_NO + "</td>" +
                "<td>" + data[k].carrier + "</td>" +
                "<td>" + data[k].TRUCK_NO + "</td>" + // 使用大写变量
                "<td>" + data[k].source_location_name + "</td>" +
                "<td>" + data[k].dest_location_name + "</td>" +
                "</tr>"; // 修正闭合标签
        }

        content += "</table>" +
            "<h5>谢谢！</h5></body></html>";
        // 2.3、邮箱列表
        var emailList = common.arrayList();//接收邮箱列表
        var contact_list=$.queryService.select("md_contact_with_carrier").eq("party__type","carrier").eq("party__id",key).findAll()
        if (contact_list.size()>0) {
            contact_list.forEach(function (contact){
                emailList.add(contact.email)
            })
        }
        var emailFinalList = common.getFinalEmailList(emailList);
        logmsg("最后的emailList=========="+emailFinalList);

        //获取附件
        var file_name="未及时上传回单列表.xls"
        var file_return2 = common.tm_construction_of_unuploaded_pod($,data,file_name);
        var file_list=common.arrayList()
        var document = new Document(file_return2.filename,file_return2.outstream.toByteArray(), "application/vnd.ms-excel");
        var code1 = $.documentService.save(document)
        file_list.add(code1)

        //记录邮件发送日志
        var email_log_map=common.hashMap()
        email_log_map.put("email_type",'未及时上传回单邮件')
        email_log_map.put("email_from","mail.trinasolar.com")
        email_log_map.put("email_to",emailFinalList)
        email_log_map.put("email_title",title)
        email_log_map.put("email_text",content)
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("tm_email_log",email_log_map);
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0  || common.isNullOrEmpty(logwireHost)) {
            //测试环境
            var email_list=common.arrayList()
            email_list.add('dade.dong@greaconsulting.com')
            email_list.add('719603766@qq.com')
            messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }else{
            //生产
            messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }

    })

}

/*未及时上传回单附件*/
common.tm_construction_of_unuploaded_pod = function($,data,file_name){
    // 1、构造填入数据

    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('未上传回单列表'); //创建sheet页
    sheet1.setColumnWidth(0, 18*256);  //列宽
    sheet1.setColumnWidth(1, 32*256);  //列宽
    sheet1.setColumnWidth(2, 16*256);  //列宽
    sheet1.setColumnWidth(3, 16*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(4, 16*256);  //列宽
    sheet1.setColumnWidth(5, 16*256);  //列宽


    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据订单类型
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["回单号","运单号","承运商","车牌号","起始地","目的地"];
    var value_title_list = ["pod_no","shipment_no","carrier","truck_no","source_location_name","dest_location_name"];
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
        var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
        row0_cell.setCellStyle(cell0Style2);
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
            var value = common.isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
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
    file_return.put("filename",file_name);
    file_return.put("outstream",outstream);
    return file_return;
}
//异常管理驳回到承运商附件
common.tmRejectToCarrierFiles = function($,data,file_name){
    // 1、构造填入数据
    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('订舱需求信息'); //创建sheet页
    sheet1.setColumnWidth(0, 16*256);  //列宽
    sheet1.setColumnWidth(1, 24*256);  //列宽
    sheet1.setColumnWidth(2, 24*256);  //列宽
    sheet1.setColumnWidth(3, 24*256);  //列宽
    sheet1.setColumnWidth(4, 24*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(5, 24*256);  //列宽
    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["异常代码","提单号/托书号","运单号","PI号","承运商简称","目的地"];
    var value_title_list = ["code","bl_no","shipment_no","pi_no","carrier_name","dest_port_name"];
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    var cell0Style2 = createCellStyleFun(workbook,false,'grey_25_percent','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
        var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
        if(cell0Value_count>13){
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
            if (value_title_list[k]=='qty' || value_title_list[k]=='power' || value_title_list[k]=='pallets'){
                var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]);
            }else{
                var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
            }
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
    file_return.put("filename",file_name);
    file_return.put("outstream",outstream);
    return file_return;
}
common.getlinedatas=function ($,list){
  //获取明细数据
  list.forEach(function (item){
      var current_grading_set=new java.util.HashSet()
      var warehouse_name_set=new java.util.HashSet()
      var line_power_set=new java.util.HashSet()

      //查询对应的明细数据
      var line_list=$.queryService.select("tm_shipment_line").eq("shipment_id",item.id).ne("scp_deleted","Y").findAll("current_grading","reservoir_area","pallets","power")
      if(line_list.size()>0){
          var map = line_list.stream().collect(Collectors.groupingBy(function (row) {
              return row.reservoir_area==null?"":row.reservoir_area
          }));
          map.forEach(function (key,list){
              if(!common.isNullOrEmpty(key)){
                  var total_pallets=0
                  list.forEach(function (line_item){
                      if(!common.isNullOrEmpty(line_item.current_grading)){
                          current_grading_set.add(line_item.current_grading)
                      }
                      total_pallets+=parseInt(line_item.pallets)
                  })
                  warehouse_name_set.add(key+"_"+total_pallets)
              }
          })

          if(current_grading_set.size()>0){
              item.current_grading=current_grading_set.toString().replace("[","").replace("]","").replaceAll(",","/")
          }
          if(warehouse_name_set.size()>0){
              item.warehouse_name=warehouse_name_set.toString().replace("[","").replace("]","").replaceAll(",","/")
          }
          line_list.forEach(function (line_item){
              if(!common.isNullOrEmpty(line_item.power)){
                  line_power_set.add(line_item.power)
              }
          })
          if(line_power_set.size()>0){
              item.single_power=line_power_set.toString().replace("[","").replace("]","").replaceAll(",","/")
          }
      }
  })
  return list
}
//支架开船到达目的港节点邮件
common.tmKcArriveDestPortCreateEmail = function($,data,file_name,d_inco_datas,f_c_inco_datas){
    logmsg("============tmKcArriveDestPortCreateEmail===============");
    logmsg("============d_inco_datas的长度为==============="+d_inco_datas.size());

    // 2、构造excel
    // 一、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet('Sea Transit'); //创建sheet页
    sheet1.setColumnWidth(0, 16*256);  //列宽
    sheet1.setColumnWidth(1, 12*256);  //列宽
    sheet1.setColumnWidth(2, 12*256);  //列宽
    sheet1.setColumnWidth(3, 12*256);  //列宽
    sheet1.setColumnWidth(4, 12*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(5, 12*256);  //列宽
    sheet1.setColumnWidth(6, 12*256);  //列宽
    sheet1.setColumnWidth(7, 12*256);  //列宽
    sheet1.setColumnWidth(8, 12*256);  //列宽
    sheet1.setColumnWidth(9, 12*256);  //列宽
    sheet1.setColumnWidth(10, 12*256);  //列宽
    sheet1.setColumnWidth(11, 12*256);  //列宽
    sheet1.setColumnWidth(12, 12*256);  //列宽
    sheet1.setColumnWidth(13, 12*256);  //列宽
    sheet1.setColumnWidth(14, 12*256);  //列宽
    sheet1.setColumnWidth(15, 12*256);  //列宽
    sheet1.setColumnWidth(16, 12*256);  //列宽
    sheet1.setColumnWidth(17, 12*256);  //列宽
    sheet1.setColumnWidth(18, 12*256);  //列宽
    sheet1.setColumnWidth(19, 12*256);  //列宽
    sheet1.setColumnWidth(20, 12*256);  //列宽

    var sheet2 = workbook.createSheet('Empty returned status D'); //创建sheet页
    sheet2.setColumnWidth(0, 16*256);  //列宽
    sheet2.setColumnWidth(1, 12*256);  //列宽
    sheet2.setColumnWidth(2, 12*256);  //列宽
    sheet2.setColumnWidth(3, 12*256);  //列宽
    sheet2.setColumnWidth(4, 12*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet2.setColumnWidth(5, 12*256);  //列宽
    sheet2.setColumnWidth(6, 12*256);  //列宽
    sheet2.setColumnWidth(7, 12*256);  //列宽
    sheet2.setColumnWidth(8, 12*256);  //列宽
    sheet2.setColumnWidth(9, 12*256);  //列宽
    sheet2.setColumnWidth(10, 12*256);  //列宽
    sheet2.setColumnWidth(11, 12*256);  //列宽
    sheet2.setColumnWidth(12, 12*256);  //列宽
    sheet2.setColumnWidth(13, 12*256);  //列宽
    sheet2.setColumnWidth(14, 12*256);  //列宽
    sheet2.setColumnWidth(15, 12*256);  //列宽
    sheet2.setColumnWidth(16, 12*256);  //列宽
    sheet2.setColumnWidth(17, 12*256);  //列宽
    sheet2.setColumnWidth(18, 12*256);  //列宽
    sheet2.setColumnWidth(19, 12*256);  //列宽
    sheet2.setColumnWidth(20, 12*256);  //列宽
    sheet2.setColumnWidth(21, 12*256);  //列宽
    sheet2.setColumnWidth(22, 12*256);  //列宽
    sheet2.setColumnWidth(23, 12*256);  //列宽
    sheet2.setColumnWidth(24, 12*256);  //列宽

    var sheet3 = workbook.createSheet('Empty returned status F&C'); //创建sheet页
    sheet3.setColumnWidth(0, 16*256);  //列宽
    sheet3.setColumnWidth(1, 12*256);  //列宽
    sheet3.setColumnWidth(2, 12*256);  //列宽
    sheet3.setColumnWidth(3, 12*256);  //列宽
    sheet3.setColumnWidth(4, 12*256);  //列宽-一个字符256列宽-一个汉字占两个字符
    sheet3.setColumnWidth(5, 12*256);  //列宽
    sheet3.setColumnWidth(6, 12*256);  //列宽
    sheet3.setColumnWidth(7, 12*256);  //列宽
    sheet3.setColumnWidth(8, 12*256);  //列宽
    sheet3.setColumnWidth(9, 12*256);  //列宽
    sheet3.setColumnWidth(10, 12*256);  //列宽
    sheet3.setColumnWidth(11, 12*256);  //列宽
    sheet3.setColumnWidth(12, 12*256);  //列宽
    sheet3.setColumnWidth(13, 12*256);  //列宽
    sheet3.setColumnWidth(14, 12*256);  //列宽
    sheet3.setColumnWidth(15, 12*256);  //列宽
    sheet3.setColumnWidth(16, 12*256);  //列宽
    sheet3.setColumnWidth(17, 12*256);  //列宽
    sheet3.setColumnWidth(18, 12*256);  //列宽
    sheet3.setColumnWidth(19, 12*256);  //列宽
    sheet3.setColumnWidth(20, 12*256);  //列宽
    sheet3.setColumnWidth(21, 12*256);  //列宽
    sheet3.setColumnWidth(22, 12*256);  //列宽
    sheet3.setColumnWidth(23, 12*256);  //列宽
    sheet3.setColumnWidth(24, 12*256);  //列宽3
    // 二、创建合并单元格对象
    // 三、设置style
    // 四、填充数据
    // a、首行数据
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["Area","Customer","Project NO","Project Name","Incoterm","Sub-PI","POL","POD","Shipping Company","Cont Size","Cont Qty","BL NO","Carrier","ETD","ATD","ETA","Update ETA","ETA difference","Free time","Remark","Logistics Operator"];
    var value_title_list = ["sales_area","customer_name","project_code","project_name","inco_term","sub_pi","port_of_source_location_name","port_of_dest_location_name","shipowner","equipment","qty","bl_no","carrier","first_etd","m_atd","first_eta","m_eta","eta_day_difference","destination_port_free_date","exception_remark","logistics_operator"];
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220,'left','1'); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
        var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
        row0_cell.setCellStyle(cell0Style1);
        row0_cell.setCellValue(cell0Value);
        cell0Value_count++;
    })

    // b、数据行
    var rowNum = 1;
    var cellStyle1 = createCellStyleFun(workbook,false,'red','字体颜色',true,true,true,true,'宋体',220,'left','1');
    var cellStyle2 = createCellStyleFun(workbook,false,'yellow','字体颜色',true,true,true,true,'宋体',220,'left','1');
    var cellStyle3 = createCellStyleFun(workbook,false,'smiliar_red_yellow','字体颜色',true,true,true,true,'宋体',220,'left','1');
    for (var i = 0; i < data.length; i++) {
        // 创建数据行对象
        var rown = sheet1.createRow(rowNum);
        var etd_color=data[i].get("etd_color_indicator")
        var eta_color=data[i].get("eta_color_indicator")
        // 根据顺序设置style及填写数据
        for (var k = 0; k < value_title_list.length; k++) {
            var rown_cellk = rown.createCell(k);
            if(value_title_list[k]=='m_atd'){
                if(etd_color=='黄色'){
                    rown_cellk.setCellStyle(cellStyle2);
                }else if(etd_color=='红色'){
                    rown_cellk.setCellStyle(cellStyle1);
                }else{
                    rown_cellk.setCellStyle(cellStyle3);
                }
            }else if(value_title_list[k]=='m_eta'){
                if(eta_color=='黄色'){
                    rown_cellk.setCellStyle(cellStyle2);
                }else if(eta_color=='红色'){
                    rown_cellk.setCellStyle(cellStyle1);
                }else{
                    rown_cellk.setCellStyle(cellStyle3);
                }
            }else{
                rown_cellk.setCellStyle(cellStyle3);
            }
            var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
            logmsg("==========value=========" + value)
            rown_cellk.setCellValue(value);
        }
        rowNum++;
    }


    //sheet2数据
    var row02 = sheet2.createRow(0);  //第一行
    var cell0Value_list2 = ["Area","Customer","Project NO","Project Name","Incoterm","Sub-PI","POL","POD","Cont Size","BL NO","Carrier","Packing List NO","Cont NO","Seal NO","ETD","ATD","ETA","Update ETA","Free time","Pick up date","Empty Returned Date","Days at port","Days container used","Remark","Logistics Operator"];
    var value_title_list2 = ["sales_area","customer_name","project_code","project_name","inco_term","sub_pi","port_of_source_location_name","port_of_dest_location_name","equipment","bl_no","carrier","srm_box_no","container_no","seal_no","first_etd","m_atd","first_eta","m_eta","destination_port_free_date","destination_pickup_time","empty_container_finish_time","days_port_day_difference","empty_container_day_difference","exception_remark","logistics_operator"];
    var cell0Value_count2 = 0;
    var cell0Style12 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220,'left','1'); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list2.forEach(function(cell0Value){
        var row0_cell = row02.createCell(cell0Value_count2);  //第一行-列
        row0_cell.setCellStyle(cell0Style12);
        row0_cell.setCellValue(cell0Value);
        cell0Value_count2++;
    })

    // b、数据行
    var rowNum2 = 1;
    var cellStyle01 = createCellStyleFun(workbook,false,'red','字体颜色',true,true,true,true,'宋体',220,'left','1');
    var cellStyle02 = createCellStyleFun(workbook,false,'yellow','字体颜色',true,true,true,true,'宋体',220,'left','1');
    var cellStyle03 = createCellStyleFun(workbook,false,'smiliar_red_yellow','字体颜色',true,true,true,true,'宋体',220,'left','1');
    for (var i = 0; i < d_inco_datas.length; i++) {
        // 创建数据行对象
        var rown = sheet2.createRow(rowNum2);
        var days_color=d_inco_datas[i].get("days_port_color_indicator")
        var empty_color=d_inco_datas[i].get("empty_container_color_indicator")
        // 根据顺序设置style及填写数据
        for (var k = 0; k < value_title_list2.length; k++) {
            var rown_cellk = rown.createCell(k);
            if(value_title_list2[k]=='days_port_day_difference'){
                if(days_color=="黄色"){
                    rown_cellk.setCellStyle(cellStyle02);
                }else if(days_color=="红色"){
                    rown_cellk.setCellStyle(cellStyle01);
                }else{
                    rown_cellk.setCellStyle(cellStyle03);
                }
            }else if(value_title_list2[k]=='empty_container_day_difference'){
                if(empty_color=='黄色'){
                    rown_cellk.setCellStyle(cellStyle02);
                }else if(empty_color=='红色'){
                    rown_cellk.setCellStyle(cellStyle01);
                }else{
                    rown_cellk.setCellStyle(cellStyle03);
                }
            }else if(value_title_list2[k]=='exception_remark'){
                //cellStyle03.setWrapText(false);
                rown_cellk.setCellStyle(cellStyle03);
            }else{
                rown_cellk.setCellStyle(cellStyle03);
            }
            var value = _isNullOrEmpty(d_inco_datas[i].get(value_title_list2[k])) ? '' : d_inco_datas[i].get(value_title_list2[k]).toString();
            logmsg("==========value=========" + value)
            rown_cellk.setCellValue(value);
        }
        rowNum2++;
    }


    //sheet3数据
    var row03 = sheet3.createRow(0);  //第一行
    var cell0Value_list3 = ["Area","Customer","Project NO","Project Name","Incoterm","Sub-PI","POL","POD","Cont Size","BL NO","Carrier","Packing List NO","Cont NO","Seal NO","ETD","ATD","ETA","Update ETA","Free time","Pick up date","Empty Returned Date","Days at port","Days container used","Remark","Logistics Operator"];
    var value_title_list3 = ["sales_area","customer_name","project_code","project_name","inco_term","sub_pi","port_of_source_location_name","port_of_dest_location_name","equipment","bl_no","carrier","srm_box_no","container_no","seal_no","first_etd","m_atd","first_eta","m_eta","destination_port_free_date","destination_pickup_time","empty_container_finish_time","days_port_day_difference","empty_container_day_difference","exception_remark","logistics_operator"];
    var cell0Value_count3 = 0;
    var cell0Style13 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220,'left','1'); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list3.forEach(function(cell0Value){
        var row0_cell = row03.createCell(cell0Value_count3);  //第一行-列
        row0_cell.setCellStyle(cell0Style13);
        row0_cell.setCellValue(cell0Value);
        cell0Value_count3++;
    })

    // b、数据行
    var rowNum3 = 1;
    for (var i = 0; i < f_c_inco_datas.length; i++) {
        // 创建数据行对象
        var rown = sheet3.createRow(rowNum3);
        var days_color=f_c_inco_datas[i].get("days_port_color_indicator")
        var empty_color=f_c_inco_datas[i].get("empty_container_color_indicator")
        // 根据顺序设置style及填写数据
        for (var k = 0; k < value_title_list3.length; k++) {
            var rown_cellk = rown.createCell(k);
            if(value_title_list3[k]=='days_port_day_difference'){
                if(days_color=="黄色"){
                    rown_cellk.setCellStyle(cellStyle02);
                }else if(days_color=="红色"){
                    rown_cellk.setCellStyle(cellStyle01);
                }else{
                    rown_cellk.setCellStyle(cellStyle03);
                }
            }else if(value_title_list3[k]=='empty_container_day_difference'){
                if(empty_color=='黄色'){
                    rown_cellk.setCellStyle(cellStyle02);
                }else if(empty_color=='红色'){
                    rown_cellk.setCellStyle(cellStyle01);
                }else{
                    rown_cellk.setCellStyle(cellStyle03);
                }
            }else if(value_title_list3[k]=='exception_remark'){
                //cellStyle03.setWrapText(false);
                rown_cellk.setCellStyle(cellStyle03);
            }else{
                rown_cellk.setCellStyle(cellStyle03);
            }
            var value = _isNullOrEmpty(f_c_inco_datas[i].get(value_title_list3[k])) ? '' : f_c_inco_datas[i].get(value_title_list3[k]).toString();
            logmsg("==========value=========" + value)
            rown_cellk.setCellValue(value);
        }
        rowNum3++;
    }
    // 返回文件信息
    var outstream = new ByteArrayOutputStream();
    workbook.write(outstream);
    workbook.close();
    var file_return = common.hashMap();
    file_return.put("filename",file_name);
    file_return.put("outstream",outstream);
    return file_return;
}

//生成调拨发货通知的邮件
common.send_transfer_scp_email = function($,head,data,email_list,status){
    var logwireHost = common.get_preference($,'LogwireHost', '');
    // 1、构造excel数据

    // 2、构造邮件
    // 2.1、标题
    var common_name=$.queryService.select("user").eq("user_gid",$.userName).find().common_name
    common_name=common.isNullOrEmpty(common_name)?$.userName:common_name
    var title="["+status+"]"+"调拨通知:"+head.customer+"-"+common_name+"-"+head.pi_number
    if(head.order_base_no.indexOf("OB")>=0){
            var tempSet = new java.util.HashSet();
            // 获取原始pi_no并去除首尾空格，处理空值
            var originalPiNo = head.pi_number || '';
            originalPiNo = originalPiNo.trim();

            // 按斜杠拆分（基础方法实现）
            var piNoParts = originalPiNo.split('/');
            var validParts = []; // 存储处理后有效的子项

            // 遍历拆分后的每个部分，去除空格并过滤空值（替代map和filter）
            for (var p = 0; p < piNoParts.length; p++) {
                var part = piNoParts[p];
                // 去除首尾空格
                var trimmedPart = '';
                if (part) {
                    trimmedPart = part.trim();
                }
                // 只保留非空部分
                if (trimmedPart !== '') {
                    validParts.push(trimmedPart);
                }
            }

            // 处理每个有效的子pi_no
            for (var m = 0; m < validParts.length; m++) {
                var currentPart = validParts[m];
                var dashCount = 0;
                var fourthDashIndex = -1;

                // 查找第四个横杠的位置
                for (var i = 0; i < currentPart.length; i++) {
                    if (currentPart.charAt(i) === '-') {
                        dashCount++;
                        if (dashCount === 4) {
                            fourthDashIndex = i;
                            break;
                        }
                    }
                }

                // 截取第四个横杠后的字符串
                var processedPiNo = (fourthDashIndex !== -1)
                    ? currentPart.substring(fourthDashIndex + 1)
                    : currentPart;

                // 添加到HashSet自动去重
                tempSet.add(processedPiNo);
            }

        var temp_list=[]
        tempSet.forEach(function (te){
            temp_list.push(te)
        })
        var pi_no = temp_list.join('/').toString();
        logmsg("最后的pi为=========="+pi_no);
        title="["+status+"]"+"调拨通知:"+"-"+common_name+"-"+pi_no+"-"+head.shipping_advice_refer_id
    }
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
        title=title+"(测试)"
    }
    // 2.2、正文
    var remarks="备注:"+(common.isNullOrEmpty(head.remark)?"":head.remark)
    var info="需要"+status+"调拨明细信息:"
    var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>"+remarks+"</h4><h4>"+info+"</h4>"
    var reservior_area_id_set=new java.util.HashSet();
    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='4' style='border-collapse:collapse; table-layout: auto; width: 100%;'>" +
        // 表头添加 padding，保持原字段名不变
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>库区</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>调拨到收货库区</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>托数</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>账套</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>发货区域</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>Lot No.</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>Customer PI No.</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>Type</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>Power</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>Qty</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>发货Customer</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>电流分档</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>销售类型</th>" +
        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>备注</th></tr>";

    for (var k = 0; k < data.length; k++) {
        // 数据处理部分保持不变（字段未做任何修改）
        data[k].reservoir_area = common.isNullOrEmpty(data[k].reservoir_area) ? '' : data[k].reservoir_area;
        data[k].dest_location_name = common.isNullOrEmpty(data[k].dest_location_name) ? '' : data[k].dest_location_name;
        data[k].pallets = common.isNullOrEmpty(data[k].pallets) ? '' : data[k].pallets;
        data[k].ac_set = common.isNullOrEmpty(data[k].ac_set) ? '' : data[k].ac_set;
        data[k].actual_source_location = common.isNullOrEmpty(data[k].actual_source_location) ? '' : data[k].actual_source_location;
        data[k].lot_no = common.isNullOrEmpty(data[k].lot_no) ? '' : data[k].lot_no;
        data[k].gpi_no = common.isNullOrEmpty(data[k].gpi_no) ? '' : data[k].gpi_no;
        data[k].product_name = common.isNullOrEmpty(data[k].product_name) ? '' : data[k].product_name;
        data[k].power = common.isNullOrEmpty(data[k].power) ? '' : data[k].power;
        data[k].qty = common.isNullOrEmpty(data[k].qty) ? '' : data[k].qty;
        data[k].customer = common.isNullOrEmpty(head.customer) ? '' : head.customer;
        data[k].channel = common.isNullOrEmpty(head.channel) ? '' : head.channel;
        data[k].current_grading = common.isNullOrEmpty(data[k].current_grading) ? '' : data[k].current_grading;
        data[k].remark = common.isNullOrEmpty(data[k].remark) ? '' : data[k].remark;
        if(!common.isNullOrEmpty(data[k].reservoir_area_id)){
            reservior_area_id_set.add(data[k].reservoir_area_id)
        }
        if(!common.isNullOrEmpty(data[k].dest_location_id)){
            reservior_area_id_set.add(data[k].dest_location_id)
        }
        // 内容单元格添加 padding，字段绑定与原代码完全一致
        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].reservoir_area +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].dest_location_name +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].pallets +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].ac_set +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].actual_source_location +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].lot_no +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].gpi_no +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].product_name +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].power  +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].qty +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ head.customer +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].current_grading +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].channel +"</td>" +
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ data[k].remark +"</td></tr>";
    }

    content = content + "</table>"
    content = content + "</body></html>";
    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    emailList.addAll(email_list)
    if(reservior_area_id_set.size()>0){
        var reservior_area_id_list=common.arrayList()
        reservior_area_id_set.forEach(function (reser){
            reservior_area_id_list.add(reser)
        })
        var reservoir_area_list=$.queryService.select("md_location").in("id",reservior_area_id_list).findAll()
        if(reservoir_area_list.size()>0){
            //根据库区编码查询对应的仓库
            var warehouse_code_list=common.arrayList()
            reservoir_area_list.forEach(function (reservoir_area){
                warehouse_code_list.add(reservoir_area.warehouse_code)
            })
            var base_code_list=common.arrayList()
            var warehouse_list=$.queryService.select("md_location").in("code",warehouse_code_list).findAll()
            if(warehouse_list.size()>0){
                var warehouse_code_list=common.arrayList()
                //根据仓库查找对应的基地
                warehouse_list.forEach(function (warehouse){
                    base_code_list.add(warehouse.warehouse_code)
                    warehouse_code_list.add(warehouse.name)
                })
                if(base_code_list.size()>0){
                    var base_list=$.queryService.select("md_location_with_contact_query").eq("type","base").in("code",base_code_list).findAll("contact__email")
                    logmsg("====查询到的基地数据为"+common.toJson(base_list))
                    if(base_list.size()>0){
                        base_list.forEach(function (base){
                            emailList.add(base.contact__email)
                        })
                    }
                }
            }
        }
    }
    var emailFinalList = common.getFinalEmailList(emailList);
    logmsg("最后的emailList=========="+emailFinalList);
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type","调拨通知")
    email_log_map.put("email_from","mail.trinasolar.com")
    email_log_map.put("email_to",emailFinalList)
    email_log_map.put("email_title",title)
    email_log_map.put("email_text",content)
    email_log_map.put("insert_user",$.userName)
    $.queryService.insert("tm_email_log",email_log_map);
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0  || common.isNullOrEmpty(logwireHost)) {
        //测试环境
        var email_list=common.arrayList()
        email_list.add('dade.dong@logwirecloud.com')
        email_list.add('719603766@qq.com')
        messageEmailService.send(title, content,email_list, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }else{
        //生产
        messageEmailService.send(title, content,emailFinalList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }
}