var OffsetDateTime = Java.type("java.time.OffsetDateTime");
var ApplicationException = Java.type("logwire.core.exceptions.ApplicationException");
var Document = Java.type("logwire.web.service.document.Document");
var HttpURLConnection = Java.type("java.net.HttpURLConnection");
var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");

var InputStream = Java.type("java.io.InputStream");
var Url = Java.type("java.net.URL");

function logmsg(msg) {
  common.getLogger("****************http.js****************").info(msg);
}
/**
 * 供应商事件接口
 * @param $
 * @param httpRequest
 * @param httpResponse
 */
// URI:/handler/trina_ser_transport
httpHandlers.trina_ser_transport = function ($, httpRequest, httpResponse) {
  var msg = common.arrayList();

  var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
  logmsg("=========bodyJson1==========" + bodyJson)
  bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
  logmsg("=========bodyJson2==========" + bodyJson)
  //获取参数值
  // var json_map = common.response2Map(bodyJson)
  var json_map = common.fromJson(bodyJson)
  logmsg("=========json_map==========" + json_map)
  var type = '';//事件类型
  var pod_no = '';//WMS编号
  var servprov = '';//供应商
  if (_isNullOrEmpty(json_map)) {
    type = httpRequest.getParameter("type")
    pod_no = httpRequest.getParameter("pod_no")
    servprov = httpRequest.getParameter("servprov")
  }else {
    type = json_map.get("type");
    pod_no = json_map.get("pod_no");
    servprov = json_map.get("servprov");

    type = _isNullOrEmpty(type) ? type : type.toString().replaceAll("\"", "");
    pod_no = _isNullOrEmpty(pod_no) ? pod_no : pod_no.toString().replaceAll("\"", "");
    servprov =  _isNullOrEmpty(servprov) ? servprov :servprov.toString().replaceAll("\"", "");
  }
  var servprov_gid = "";
  logmsg("=========type==========" + type)
  logmsg("=========pod_no==========" + pod_no)
  logmsg("=========servprov==========" + servprov)

  if (pod_no == null || pod_no == undefined || pod_no == '') {
    msg.add(common.hashMap("code","1002",
                           "msg","error:货单编号不能为空"));
  }
  if (servprov == null || servprov == undefined || servprov == '') {
    msg.add(common.hashMap("code","1003",
                           "msg","error:供应商标识不能为空"));
  }else {
    var servprovs = $.queryService.select("location").eq("location_xid",servprov).findAll()
    if (servprovs.size() <= 0) {
      msg.add(common.hashMap("code","1004",
                             "msg","error:供应商标识不合规"));
    }else {
      servprov_gid = servprovs[0].location_gid;
    }
  }

  var attribute1 = '';//扩展字段1
  var attribute2 = '';//扩展字段2
  var attribute3 = '';//扩展字段3
  var attribute4 = '';//扩展字段4
  var attribute5 = '';//扩展字段5
  var attribute_date1 = '';//扩展时间字段1
  var attribute_date2 = '';//扩展时间字段2
  var attribute_date3 = '';//扩展时间字段3
  var attribute_date4 = '';//扩展时间字段4
  var attribute_date5 = '';//扩展时间字段5
  if (_isNullOrEmpty(json_map)) {
    attribute1 = httpRequest.getParameter("attribute1")//扩展字段1
    attribute2 = httpRequest.getParameter("attribute2")//扩展字段2
    attribute3 = httpRequest.getParameter("attribute3")//扩展字段3
    attribute4 = httpRequest.getParameter("attribute4")//扩展字段4
    attribute5 = httpRequest.getParameter("attribute5")//扩展字段5
    attribute_date1 = httpRequest.getParameter("attribute_date1")//扩展时间字段1
    attribute_date2 = httpRequest.getParameter("attribute_date2")//扩展时间字段2
    attribute_date3 = httpRequest.getParameter("attribute_date3")//扩展时间字段3
    attribute_date4 = httpRequest.getParameter("attribute_date4")//扩展时间字段4
    attribute_date5 = httpRequest.getParameter("attribute_date5")//扩展时间字段5
  }else {
    attribute1 = json_map.get("attribute1");//扩展字段1
    attribute2 = json_map.get("attribute2");//扩展字段2
    attribute3 = json_map.get("attribute3");//扩展字段3
    attribute4 = json_map.get("attribute4");//扩展字段4
    attribute5 = json_map.get("attribute5");//扩展字段5
    attribute_date1 = json_map.get("attribute_date1");//扩展时间字段1
    attribute_date2 = json_map.get("attribute_date2");//扩展时间字段2
    attribute_date3 = json_map.get("attribute_date3");//扩展时间字段3
    attribute_date4 = json_map.get("attribute_date4");//扩展时间字段4
    attribute_date5 = json_map.get("attribute_date5");//扩展时间字段5

    attribute1 = _isNullOrEmpty(attribute1) ? attribute1 : attribute1.toString().replaceAll("\"", "");
    attribute2 = _isNullOrEmpty(attribute2) ? attribute2 : attribute2.toString().replaceAll("\"", "");
    attribute3 = _isNullOrEmpty(attribute3) ? attribute3 : attribute3.toString().replaceAll("\"", "");
    attribute4 = _isNullOrEmpty(attribute4) ? attribute4 : attribute4.toString().replaceAll("\"", "");
    attribute5 = _isNullOrEmpty(attribute5) ? attribute5 : attribute5.toString().replaceAll("\"", "");
    attribute_date1 = _isNullOrEmpty(attribute_date1) ? attribute_date1 : attribute_date1.toString().replaceAll("\"", "");
    attribute_date2 = _isNullOrEmpty(attribute_date2) ? attribute_date2 : attribute_date2.toString().replaceAll("\"", "");
    attribute_date3 = _isNullOrEmpty(attribute_date3) ? attribute_date3 : attribute_date3.toString().replaceAll("\"", "");
    attribute_date4 = _isNullOrEmpty(attribute_date4) ? attribute_date4 : attribute_date4.toString().replaceAll("\"", "");
    attribute_date5 = _isNullOrEmpty(attribute_date5) ? attribute_date5 : attribute_date5.toString().replaceAll("\"", "");
  }

  //根据pod_no查询运单号
  var shipment_gid = '';
  var shipment_xid = '';
  // var shipment = $.queryService.select("lw_podQuery").eq("pod_no",pod_no).findAll();
  var shipment = $.queryService.select("lw_pod").eq("pod_no",pod_no).findAll();
  if (shipment.size() > 0) {
    shipment_gid = shipment[0].shipment_gid;
    // shipment_xid = shipment[0].shipment_gid__shipment_xid;
    var log_else = $.queryService.select("trina_ser_transport_log").eq("pod_no",pod_no).findAll();
    for (var j = 0; j < log_else.length; j++) {
      if (log_else[j].shipment_gid == null || log_else[j].shipment_gid == undefined || log_else[j].shipment_gid == '') {
        log_else[j].shipment_gid = shipment_gid;
        $.queryService.update("trina_ser_transport_log",log_else[j]);
      }
    }
    // var ie_else = $.queryService.select("ie_shipmentstatus").eq("attribute13",pod_no).findAll();
    var ie_else_sql = "select * from ie_shipmentstatus where status_code_gid in ('TRINA.SIGN_HTTP','TRINA.ARRIVED_HTTP','TRINA.ENROUTE_HTTP','TRINA.DELIVERY_HTTP','TRINA.DISPATCH_HTTP') and attribute13 = '"+ pod_no +"'";
    var ie_else = $.queryService.jdbcTemplate.queryForList(ie_else_sql);
    for (var k = 0; k < ie_else.length; k++) {
      if (ie_else[k].shipment_gid == null || ie_else[k].shipment_gid == undefined || ie_else[k].shipment_gid == '') {
        ie_else[k].shipment_gid = shipment_gid;
        $.queryService.update("ie_shipmentstatus",ie_else[k]);
      }
    }
  }

  if (msg.size() <= 0) {
    if (type == 'dispatch') {
      // 派车
      // 司机：姓名/身份证号、手机号、车牌号
      var driver_name = '';//司机姓名
      var driver_id = '';//司机身份证号码
      var phone = '';//司机手机号
      var license = '';//车牌号
      if (_isNullOrEmpty(json_map)) {
        driver_name = httpRequest.getParameter("driver_name")//司机姓名
        driver_id = httpRequest.getParameter("driver_id")//司机身份证号码
        phone = httpRequest.getParameter("phone")//司机手机号
        license = httpRequest.getParameter("license")//车牌号
      }else {
        driver_name = json_map.get("driver_name");//司机姓名
        driver_id = json_map.get("driver_id");//司机身份证号码
        phone = json_map.get("phone");//司机手机号
        license = json_map.get("license");//车牌号

        driver_name = _isNullOrEmpty(driver_name) ? driver_name : driver_name.toString().replaceAll("\"", "");
        driver_id = _isNullOrEmpty(driver_id) ? driver_id : driver_id.toString().replaceAll("\"", "");
        phone = _isNullOrEmpty(phone) ? phone : phone.toString().replaceAll("\"", "");
        license = _isNullOrEmpty(license) ? license : license.toString().replaceAll("\"", "");
      }

      if (driver_name == '' || driver_name == null || driver_name == undefined) {
        msg.add(common.hashMap("code","1010",
        "msg","error:司机名称为空"));
        // msg.put("code","1010");
        // msg.put("msg","error:司机名称为空");
      }

      if (driver_id == '' || driver_id == null || driver_id == undefined) {
        msg.add(common.hashMap("code","1020",
        "msg","error:司机身份证号码为空"));
        // msg.put("code","1020");
        // msg.put("msg","error:司机身份证号码为空");
      }else {
        if (driver_id.toString().length != 18) {
          msg.add(common.hashMap("code","1021",
          "msg","error:司机身份证号码位数有误"));
          // msg.put("code","1021");
          // msg.put("msg","error:司机身份证号码位数有误");
        }else if (!/^[1-9]\d{5}(18|19|20)\d{2}((0[1-9])|(1[0-2]))(([0-2][1-9])|10|20|30|31)\d{3}[0-9Xx]$/.test(driver_id.toString())) {
          msg.add(common.hashMap("code","1022",
          "msg","error:司机身份证号码不合规"));
          // msg.put("code","1022");
          // msg.put("msg","error:司机身份证号码不合规");
        }
      }

      if (phone == '' || phone == null || phone == undefined) {
        msg.add(common.hashMap("code","1030",
        "msg","error:司机手机号码为空"));
        // msg.put("code","1030");
        // msg.put("msg","error:司机手机号码为空");
      }else {
        if (phone.toString().length != 11) {
          msg.add(common.hashMap("code","1031",
          "msg","error:司机手机号码位数有误"));
          // msg.put("code","1031");
          // msg.put("msg","error:司机手机号码位数有误");
        }
      }

      if (license == '' || license == null || license == undefined) {
        msg.add(common.hashMap("code","1040",
        "msg","error:车牌号为空"));
        // msg.put("code","1040");
        // msg.put("msg","error:车牌号为空");
      }else {
        if (license.toString().length != 7) {
          msg.add(common.hashMap("code","1041",
          "msg","error:车牌号位数有误"));
        }
        if (!/^([京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领A-Z]{1}[A-Z]{1}(([0-9]{5}[DF])|([DF]([A-HJ-NP-Z0-9])[0-9]{4})))|([京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领A-Z]{1}[A-Z]{1}[A-HJ-NP-Z0-9]{4}[A-HJ-NP-Z0-9挂学警港澳]{1})$/.test(license.toString())) {
          msg.add(common.hashMap("code","1042",
          "msg","error:车牌号不合规"));
          // msg.put("code","1041");
          // msg.put("msg","error:车牌号不合规");
        }
      }

      var msg_json;
      var log_code = '0'
      if (msg.size() > 0) {
        msg_json = common.toJson(msg)
        log_code = '-1'
      }else {
        msg_json = 'success'
      }

      var trina_ser_transport_log = common.hashMap();
      var nextvalSql_log = "select trina_ser_transport_log_seq.nextval nextval from dual"
      var nextvalList_log = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql_log)
      var trina_ser_transport_log_id = nextvalList_log.get(0).get("nextval")
      trina_ser_transport_log.put("id",trina_ser_transport_log_id)
      trina_ser_transport_log.put("type",type)  //类型
      trina_ser_transport_log.put("pod_no",pod_no)  //货单编号
      trina_ser_transport_log.put("shipment_gid",shipment_gid)  //运单gid
      trina_ser_transport_log.put("driver_name",driver_name)  //司机姓名
      trina_ser_transport_log.put("driver_id",driver_id)  //司机身份证号
      trina_ser_transport_log.put("phone",phone)  //司机手机号
      trina_ser_transport_log.put("license",license)  //车牌号
      trina_ser_transport_log.put("msg",msg_json) //msg
      trina_ser_transport_log.put("code",log_code)  //code
      trina_ser_transport_log.put("servprov_gid",servprov_gid)  //供应商gid
      trina_ser_transport_log.put("servprov",servprov)  //供应商标识
      trina_ser_transport_log.put("domain_name","TRINA")  //domain_name
      trina_ser_transport_log.put("insert_user","TRINA.EDI")
      trina_ser_transport_log.put("insert_date",$.now())
      $.queryService.insert("trina_ser_transport_log",trina_ser_transport_log)

      if (msg.size() <= 0) {
        //插入运输事件
        var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
        var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
        var transaction_no = nextvalList.get(0).get("nextval")
        var ie_data = common.hashMap()
        ie_data.put("i_transaction_no", transaction_no) //事件号
        ie_data.put("domain_name", 'TRINA')
        ie_data.put("shipment_gid",shipment_gid)  //运单号
        ie_data.put("attribute13",pod_no) //货单编号
        ie_data.put("status_code_gid", "TRINA.DISPATCH_HTTP") //派车事件(接口)
        ie_data.put("eventdate", $.now()) //事件时间
        ie_data.put("insert_user", "TRINA.EDI")
        ie_data.put("insert_date", $.now())
        ie_data.put("event_received_date", $.now()) //事件上传时间
        logmsg("=========派车=========" + ie_data)
        $.queryService.insert("ie_shipmentstatus",ie_data)
      }
    }else if (type == 'deliver') {
      // 发货
      // 发货时间、地点
      var delivery_time = '';//发货时间
      var delivery_place = '';//发货地点
      if (_isNullOrEmpty(json_map)) {
        delivery_time = httpRequest.getParameter("time")//发货时间
        delivery_place = httpRequest.getParameter("place")//发货地点
      }else {
        delivery_time = json_map.get("time");//发货时间
        delivery_place = json_map.get("place");//发货地点
        delivery_time = _isNullOrEmpty(delivery_time) ? delivery_time :  delivery_time.toString().replaceAll("\"", "");
        delivery_place = _isNullOrEmpty(delivery_place) ? delivery_place :  delivery_place.toString().replaceAll("\"", "");
      }

      if (delivery_time == '' || delivery_time == null || delivery_time == undefined) {
        msg.add(common.hashMap("code","2010",
        "msg","error:发货时间为空"));
      }

      if (delivery_place == '' || delivery_place == null || delivery_place == undefined) {
        msg.add(common.hashMap("code","2020",
        "msg","error:发货地点为空"));
      }

      var msg_json;
      var log_code = '0'
      if (msg.size() > 0) {
        msg_json = common.toJson(msg)
        log_code = '-1'
      }else {
        msg_json = 'success'
      }

      var trina_ser_transport_log = common.hashMap();
      var nextvalSql_log = "select trina_ser_transport_log_seq.nextval nextval from dual"
      var nextvalList_log = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql_log)
      var trina_ser_transport_log_id = nextvalList_log.get(0).get("nextval")
      trina_ser_transport_log.put("id",trina_ser_transport_log_id)
      trina_ser_transport_log.put("type",type)
      trina_ser_transport_log.put("pod_no",pod_no)
      trina_ser_transport_log.put("shipment_gid",shipment_gid)
      // trina_ser_transport_log.put("delivery_time",delivery_time)
      trina_ser_transport_log.put("delivery_time",common.parseDateTime(delivery_time, 'yyyy-MM-dd HH:mm:ss'))
      trina_ser_transport_log.put("delivery_place",delivery_place)
      trina_ser_transport_log.put("msg",msg_json) //msg
      trina_ser_transport_log.put("code",log_code)  //code
      trina_ser_transport_log.put("servprov_gid",servprov_gid)  //供应商gid
      trina_ser_transport_log.put("servprov",servprov)  //供应商标识
      trina_ser_transport_log.put("domain_name","TRINA")  //domain_name
      trina_ser_transport_log.put("insert_user","TRINA.EDI")
      trina_ser_transport_log.put("insert_date",$.now())
      $.queryService.insert("trina_ser_transport_log",trina_ser_transport_log)

      if (msg.size() <= 0) {
        //插入运输事件
        var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
        var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
        var transaction_no = nextvalList.get(0).get("nextval")
        var ie_data = common.hashMap()
        ie_data.put("i_transaction_no", transaction_no) //事件号
        ie_data.put("domain_name", 'TRINA')
        ie_data.put("shipment_gid",shipment_gid)  //运单号
        ie_data.put("attribute13",pod_no) //货单编号
        ie_data.put("status_code_gid", "TRINA.DELIVERY_HTTP") //发货事件(接口)
        // ie_data.put("eventdate", delivery_time) //事件时间
        ie_data.put("eventdate",common.parseDateTime(delivery_time, 'yyyy-MM-dd HH:mm:ss'))
        ie_data.put("attribute6", delivery_place) //发货地点
        ie_data.put("insert_user", "TRINA.EDI")
        ie_data.put("insert_date", $.now())
        ie_data.put("event_received_date", $.now()) //事件上传时间
        logmsg("=========发货=========" + ie_data)
        $.queryService.insert("ie_shipmentstatus",ie_data)
      }

    }else if (type == 'onload') {
      // 在途
      // 时间地点经纬度
      var onload_time = '';//在途时间上报
      var onload_place = '';//在途地点上报
      var lon = '';//经度
      var lat = '';//纬度
      if (_isNullOrEmpty(json_map)) {
        onload_time = httpRequest.getParameter("time")//在途时间上报
        onload_place = httpRequest.getParameter("place")//在途地点上报
        lon = httpRequest.getParameter("lon")//经度
        lat = httpRequest.getParameter("lat")//纬度
      }else {
        onload_time = json_map.get("time");//在途时间上报
        onload_place = json_map.get("place");//在途地点上报
        lon = json_map.get("lon");//经度
        lat = json_map.get("lat");//纬度
        onload_time = _isNullOrEmpty(onload_time) ? onload_time :  onload_time.toString().replaceAll("\"", "");
        onload_place = _isNullOrEmpty(onload_place) ? onload_place :  onload_place.toString().replaceAll("\"", "");
        lon = _isNullOrEmpty(lon) ? lon :  lon.toString().replaceAll("\"", "");
        lat = _isNullOrEmpty(lat) ? lat :  lat.toString().replaceAll("\"", "");
      }

      if (onload_time == '' || onload_time == null || onload_time == undefined) {
        msg.add(common.hashMap("code","3010",
        "msg","error:在途时间为空"));
      }

      if (onload_place == '' || onload_place == null || onload_place == undefined) {
        msg.add(common.hashMap("code","3020",
        "msg","error:在途地点为空"));
      }

      var msg_json;
      var log_code = '0'
      if (msg.size() > 0) {
        msg_json = common.toJson(msg)
        log_code = '-1'
      }else {
        msg_json = 'success'
      }

      var trina_ser_transport_log = common.hashMap();
      var nextvalSql_log = "select trina_ser_transport_log_seq.nextval nextval from dual"
      var nextvalList_log = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql_log)
      var trina_ser_transport_log_id = nextvalList_log.get(0).get("nextval")
      trina_ser_transport_log.put("id",trina_ser_transport_log_id)
      trina_ser_transport_log.put("type",type)
      trina_ser_transport_log.put("pod_no",pod_no)
      trina_ser_transport_log.put("shipment_gid",shipment_gid)
      // trina_ser_transport_log.put("onload_time",onload_time)
      trina_ser_transport_log.put("onload_time",common.parseDateTime(onload_time, 'yyyy-MM-dd HH:mm:ss'))
      trina_ser_transport_log.put("onload_place",onload_place)
      trina_ser_transport_log.put("lon",lon)
      trina_ser_transport_log.put("lat",lat)
      trina_ser_transport_log.put("msg",msg_json) //msg
      trina_ser_transport_log.put("code",log_code)  //code
      trina_ser_transport_log.put("servprov_gid",servprov_gid)  //供应商gid
      trina_ser_transport_log.put("servprov",servprov)  //供应商标识
      trina_ser_transport_log.put("domain_name","TRINA")  //domain_name
      trina_ser_transport_log.put("insert_user","TRINA.EDI")
      trina_ser_transport_log.put("insert_date",$.now())
      $.queryService.insert("trina_ser_transport_log",trina_ser_transport_log)

      if (msg.size() <= 0) {
        //插入运输事件
        var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
        var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
        var transaction_no = nextvalList.get(0).get("nextval")
        var ie_data = common.hashMap()
        ie_data.put("i_transaction_no", transaction_no) //事件号
        ie_data.put("domain_name", 'TRINA')
        ie_data.put("shipment_gid",shipment_gid)  //运单号
        ie_data.put("attribute13",pod_no) //货单编号
        ie_data.put("status_code_gid", "TRINA.ENROUTE_HTTP") //在途跟踪事件(接口)
        // ie_data.put("eventdate", onload_time) //事件时间
        ie_data.put("eventdate",common.parseDateTime(onload_time, 'yyyy-MM-dd HH:mm:ss'))
        ie_data.put("attribute6", onload_place) //在途跟踪地点
        ie_data.put("attribute1", lat) //纬度
        ie_data.put("attribute2", lon) //经度
        ie_data.put("insert_user", "TRINA.EDI")
        ie_data.put("insert_date", $.now())
        ie_data.put("event_received_date", $.now()) //事件上传时间
        logmsg("=========在途=========" + ie_data)
        $.queryService.insert("ie_shipmentstatus",ie_data)
      }

    }else if (type == 'arrival') {
      // 到货
      // 到货时间、地点
      var arrival_time = '';//到货时间
      var arrival_place = '';//到货地点
      if (_isNullOrEmpty(json_map)) {
        arrival_time = httpRequest.getParameter("time")//到货时间
        arrival_place = httpRequest.getParameter("place")//到货地点
      }else {
        arrival_time = json_map.get("time");//到货时间
        arrival_place = json_map.get("place");//到货地点
        arrival_time = _isNullOrEmpty(arrival_time) ? arrival_time : arrival_time.toString().replaceAll("\"", "");
        arrival_place = _isNullOrEmpty(arrival_place) ? arrival_place : arrival_place.toString().replaceAll("\"", "");
      }

      if (arrival_time == '' || arrival_time == null || arrival_time == undefined) {
        msg.add(common.hashMap("code","4010",
        "msg","error:到货时间为空"));
      }

      if (arrival_place == '' || arrival_place == null || arrival_place == undefined) {
        msg.add(common.hashMap("code","4020",
        "msg","error:到货地点为空"));
      }

      var msg_json;
      var log_code = '0'
      if (msg.size() > 0) {
        msg_json = common.toJson(msg)
        log_code = '-1'
      }else {
        msg_json = 'success'
      }

      var trina_ser_transport_log = common.hashMap();
      var nextvalSql_log = "select trina_ser_transport_log_seq.nextval nextval from dual"
      var nextvalList_log = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql_log)
      var trina_ser_transport_log_id = nextvalList_log.get(0).get("nextval")
      trina_ser_transport_log.put("id",trina_ser_transport_log_id)
      trina_ser_transport_log.put("type",type)
      trina_ser_transport_log.put("pod_no",pod_no)
      trina_ser_transport_log.put("shipment_gid",shipment_gid)
      trina_ser_transport_log.put("arrival_time",common.parseDateTime(arrival_time, 'yyyy-MM-dd HH:mm:ss'))
      trina_ser_transport_log.put("arrival_place",arrival_place)
      trina_ser_transport_log.put("msg",msg_json) //msg
      trina_ser_transport_log.put("code",log_code)  //code
      trina_ser_transport_log.put("servprov_gid",servprov_gid)  //供应商gid
      trina_ser_transport_log.put("servprov",servprov)  //供应商标识
      trina_ser_transport_log.put("domain_name","TRINA")  //domain_name
      trina_ser_transport_log.put("insert_user","TRINA.EDI")
      trina_ser_transport_log.put("insert_date",$.now())
      $.queryService.insert("trina_ser_transport_log",trina_ser_transport_log)

      if (msg.size() <= 0) {
        //插入运输事件
        var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
        var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
        var transaction_no = nextvalList.get(0).get("nextval")
        var ie_data = common.hashMap()
        ie_data.put("i_transaction_no", transaction_no) //事件号
        ie_data.put("domain_name", 'TRINA')
        ie_data.put("shipment_gid",shipment_gid)  //运单号
        ie_data.put("attribute13",pod_no) //货单编号
        ie_data.put("status_code_gid", "TRINA.ARRIVED_HTTP") //到货事件(接口)
        // ie_data.put("eventdate", arrival_time) //事件时间
        ie_data.put("eventdate",common.parseDateTime(arrival_time, 'yyyy-MM-dd HH:mm:ss'))
        ie_data.put("attribute6", arrival_place) //到货地点
        ie_data.put("insert_user", "TRINA.EDI")
        ie_data.put("insert_date", $.now())
        ie_data.put("event_received_date", $.now()) //事件上传时间
        logmsg("=========到货=========" + ie_data)
        $.queryService.insert("ie_shipmentstatus",ie_data)
      }

    }else if (type == 'sign') {
      logmsg("============sign==========")
      // 签收
      // 时间、地点、回单照片上传、应签收数量、实签收数量、签收人、签收时间、WMS编号
        var sign_time = '';//签收上报时间
        var sign_place = '';//签收上报地点
      	var multimap//上传文件
        var wms_qty = '';//应签收数量
        var qty = '';//实际签收数量
        var signer = '';//签收人
        var actual_signing_time = '';//签收时间
      if (_isNullOrEmpty(json_map)) {
        sign_time = httpRequest.getParameter("time")//签收上报时间
        sign_place = httpRequest.getParameter("place")//签收上报地点
      	multimap = httpRequest.getFileMap();//上传文件
        wms_qty = httpRequest.getParameter("wms_qty")//应签收数量
        qty = httpRequest.getParameter("qty")//实际签收数量
        signer = httpRequest.getParameter("signer")//签收人
        actual_signing_time = httpRequest.getParameter("actual_signing_time")//签收时间
      }else {
        sign_time = json_map.get("time");//签收上报时间
        sign_place = json_map.get("place");//签收上报地点
        file_url = json_map.get("file_url");//上传文件url
        wms_qty = json_map.get("wms_qty");//应签收数量
        qty = json_map.get("qty");//实际签收数量
        signer = json_map.get("signer");//签收人
        actual_signing_time = json_map.get("actual_signing_time");//签收时间

        sign_time = _isNullOrEmpty(sign_time) ? sign_time : sign_time.toString().replaceAll("\"", "");
        sign_place = _isNullOrEmpty(sign_place) ? sign_place : sign_place.toString().replaceAll("\"", "");
        file_url = _isNullOrEmpty(file_url) ? file_url : file_url.toString().replaceAll("\"", "");
        wms_qty = _isNullOrEmpty(wms_qty) ? wms_qty : wms_qty.toString().replaceAll("\"", "");
        qty = _isNullOrEmpty(qty) ? qty : qty.toString().replaceAll("\"", "");
        signer = _isNullOrEmpty(signer) ? signer : signer.toString().replaceAll("\"", "");
        actual_signing_time = _isNullOrEmpty(actual_signing_time) ? actual_signing_time : actual_signing_time.toString().replaceAll("\"", "");
      }

      logmsg("=========multimap========" + multimap)
      logmsg("=========sign_time========" + sign_time)
      logmsg("=========sign_place========" + sign_place)
      logmsg("=========wms_qty========" + wms_qty)
      logmsg("=========qty========" + qty)
      logmsg("=========signer========" + signer)
      logmsg("=========actual_signing_time========" + actual_signing_time)

      if (sign_time == '' || sign_time == null || sign_time == undefined) {
        msg.add(common.hashMap("code","5010",
        "msg","error:签收上报时间为空"));
      }

      if (sign_place == '' || sign_place == null || sign_place == undefined) {
        msg.add(common.hashMap("code","5020",
        "msg","error:签收上报地点为空"));
      }

      if (wms_qty == '' || wms_qty == null || wms_qty == undefined) {
        msg.add(common.hashMap("code","5030",
        "msg","error:应签收数量为空"));
      }

      if (qty == '' || qty == null || qty == undefined) {
        msg.add(common.hashMap("code","5040",
        "msg","error:实签收数量为空"));
      }

      if (signer == '' || signer == null || signer == undefined) {
        msg.add(common.hashMap("code","5050",
        "msg","error:签收人为空"));
      }

      if (actual_signing_time == '' || actual_signing_time == null || actual_signing_time == undefined) {
        msg.add(common.hashMap("code","5060",
        "msg","error:签收时间为空"));
      }

      var imgs ="";
      if(multimap == null || multimap == undefined || multimap == ''){
        if (_isNullOrEmpty(file_url)) {
          msg.add(common.hashMap("code","5070",
                                 "msg","error:上传图片文件不能为空！"))
        }else {
          // 1、接收到图片url
          var UUID = Java.type("java.util.UUID");
          //图片流数组
          var bytes = common.arrayList();
          var names = common.arrayList();
          var file_url_list = file_url.toString().split("|");
          logmsg("=========file_url_list=========" + file_url_list)
          for (var i = 0; i < file_url_list.length; i++) {
            var urlpath = file_url_list[i];
            logmsg("=========urlpath=========" + urlpath)

            var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
            var filenamelist = common.arrayList();
            filenamelist = urlpath.split("/");
            logmsg("=========filenamelist=========" + filenamelist)
            var filename = filenamelist[filenamelist.length - 1];
            logmsg("=========filename=========" + filename)
            var ft = filename.split(".")[1];
            var code = fileid+"."+ft;
            var external_code = fileid+"."+ft;

            var url = new Url(urlpath);
            //打开url链接
            var conn = url.openConnection();
            conn.setDoOutput(true);
            conn.setDoInput(true);
            conn.setConnectTimeout(80000);
            conn.setReadTimeout(80000);
            conn.setUseCaches(false);
            conn.connect();
            //s输入流
            var inStream = conn.getInputStream();
            var count = conn.getContentLength();
            var contentType = conn.getContentType();
            var ByteArrayType = Java.type("byte[]");
            var byte = new ByteArrayType(1024);
            var out = new ByteArrayOutputStream(1024);
            var size = 0;
            // var titles = pics[i].split(".");
            //读文本到最后一行为-1时，退出
            while ((size = inStream.read(byte)) != -1) {
              out.write(byte, 0, size);
            }
            //批量下载存入document表，调文件服务
            // var document = new Document(
            //   null,
            //   null,
            //   pics[i],
            //   out.toByteArray().length,
            //   contentType
            // );
            // document.setBytes(out.toByteArray());
            // var code = $.documentService.save(document, "", "ssssss.png");

            var map =common.hashMap();
            map.put("code",code);
            map.put("data",out.toByteArray());
            $.queryService.insert("document_storage",map);
            logmsg("=========map========" + map)
            var document1 =common.hashMap();
            document1.put("code",code);
            document1.put("external_code",external_code);
            document1.put("filename",filename);
            document1.put("mime",contentType);
            document1.put("size",out.toByteArray().length);
            $.queryService.insert("document",document1);
            logmsg("=========document1========" + document1);
            imgs = imgs + '|' + code
          }
        }
      }else {
        // 2、接收到图片MultipartFile
        var UUID = Java.type("java.util.UUID");
        for(var key in multimap){
          logmsg("=========~~~multimap~~~========")
          var file = multimap.get(key);
          logmsg("=========file========" + file)
          var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
          var filename = file.getOriginalFilename();
          var img_type = file.getContentType();
          var size = file.getSize();//图片长度
          var bytes = file.getBytes();
          var ft = filename.split(".")[1];
          var code = fileid+"."+ft;
          var external_code = fileid+"."+ft;
          logmsg("****************1、"+fileid+"2、"+img_type+"3、"+size+"4、"+filename+"5、"+ft)
          var map =common.hashMap();
          map.put("code",code);
          map.put("data",bytes);
          $.queryService.insert("document_storage",map);
          logmsg("=========map========" + map)
          var document1 =common.hashMap();
          document1.put("code",code);
          document1.put("external_code",external_code);
          document1.put("filename",filename);
          document1.put("mime",img_type);
          document1.put("size",size);
          $.queryService.insert("document",document1);
          logmsg("=========document1========" + document1);
          imgs = imgs + '|' + code
        }
      }
      imgs = imgs == '' ? imgs : imgs.slice(1);
      logmsg("=========imgs========" + imgs)

      var msg_json;
      var log_code = '0'
      if (msg.size() > 0) {
        msg_json = common.toJson(msg)
        log_code = '-1'
      }else {
        msg_json = 'success'
      }

      var trina_ser_transport_log = common.hashMap();
      var nextvalSql_log = "select trina_ser_transport_log_seq.nextval nextval from dual"
      var nextvalList_log = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql_log)
      logmsg("=========nextvalList_log========" + nextvalList_log)
      var trina_ser_transport_log_id = nextvalList_log.get(0).get("nextval")
      trina_ser_transport_log.put("id",trina_ser_transport_log_id)
      trina_ser_transport_log.put("type",type)
      trina_ser_transport_log.put("pod_no",pod_no)
      trina_ser_transport_log.put("shipment_gid",shipment_gid)
      trina_ser_transport_log.put("sign_time",common.parseDateTime(sign_time, 'yyyy-MM-dd HH:mm:ss'))
      trina_ser_transport_log.put("sign_place",sign_place)
      trina_ser_transport_log.put("wms_qty",wms_qty)
      trina_ser_transport_log.put("qty",qty)
      trina_ser_transport_log.put("signer",signer)
      trina_ser_transport_log.put("actual_signing_time",common.parseDateTime(actual_signing_time, 'yyyy-MM-dd HH:mm:ss'))
      trina_ser_transport_log.put("msg",msg_json) //msg
      trina_ser_transport_log.put("code",log_code)  //code
      trina_ser_transport_log.put("servprov_gid",servprov_gid)  //供应商gid
      trina_ser_transport_log.put("servprov",servprov)  //供应商标识
      trina_ser_transport_log.put("domain_name","TRINA")  //domain_name
      trina_ser_transport_log.put("insert_user","TRINA.EDI")
      trina_ser_transport_log.put("insert_date",$.now())
      trina_ser_transport_log.put("imgs_address",imgs)
      logmsg("=========trina_ser_transport_log========" + trina_ser_transport_log)
      $.queryService.insert("trina_ser_transport_log",trina_ser_transport_log)

      if (msg.size() <= 0) {
        //插入运输事件
        var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
        var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
        var transaction_no = nextvalList.get(0).get("nextval")
        var ie_data = common.hashMap()
        ie_data.put("i_transaction_no", transaction_no) //事件号
        ie_data.put("domain_name", 'TRINA')
        ie_data.put("shipment_gid",shipment_gid)  //运单号
        ie_data.put("attribute13",pod_no) //货单编号
        ie_data.put("status_code_gid", "TRINA.SIGN_HTTP") //签收事件(接口)
        // ie_data.put("eventdate", sign_time) //事件时间
        ie_data.put("eventdate",common.parseDateTime(sign_time, 'yyyy-MM-dd HH:mm:ss'))
        ie_data.put("attribute6", sign_place) //签收地点
        ie_data.put("attribute_number1", qty) //实际签收数量
        ie_data.put("insert_user", "TRINA.EDI")
        ie_data.put("insert_date", $.now())
        ie_data.put("event_received_date", $.now()) //事件上传时间
        logmsg("=========签收=========" + ie_data)
        $.queryService.insert("ie_shipmentstatus",ie_data)
      }

      // 优化-派车发车事件时，无运单号问题
      if (shipment_gid != '') {

      }

    }else {
      // 类型错误
      msg.add(common.hashMap("code","1001",
      "msg","error:事件类型:["+ type +"]不合规"));
    }
  }

  //返回结果
  var data = common.hashMap();
  if(msg.size()>0){
      data.put("code",-1);
      data.put("message", msg);
  }else{
     data.put("code",0);
     data.put("message", "success");
  }
  var result = common.hashMap()
  result.put("result", data)
  logmsg("=========json=========" + common.toJson(result));
  // httpResponse.addHeader('Content-Type', 'multipart/form-data')
  httpResponse.addHeader('Content-Type', 'application/json')
  httpResponse.writer.print(common.toJson(result))
}
httpHandlers.trina_ser_transport.path = '/trina_ser_transport'

common.strToDate= function(str,format){
	 var time = java.time.LocalDateTime.parse(str, java.time.format.DateTimeFormatter.ofPattern(format));
	 var date =  java.time.OffsetDateTime.of(time,java.time.ZoneOffset.of("+08:00"))
	 return date;
}

//字符串转map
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
