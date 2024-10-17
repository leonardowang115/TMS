// TMS4期，针对wms接口改造，包含三个接口
/*
  1、装车计划  TMS→WMS
  2、实际发货信息反馈  WMS→TMS
  3、仓库地址信息同步  WMS→TMS
*/
var Collectors = Java.type("java.util.stream.Collectors");
function logmsg(msg) {
    common.getLogger("wmsapi_2023.js").info(msg);
}

//仓库实际发运物流信息反馈接口
httpHandlers.warehouseShipmentInfoFeedback = function ($, httpRequest, httpResponse) {
    logmsg("==========warehouseShipmentInfoFeedback====开始====")

    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list==========" + json_list)

    var data = common.hashMap();
    var result = common.hashMap()
    var interface_log_map = common.hashMap();
    // var ResponseData = Java.type("logwire.web.service.ResponseData");
    // var responseData = new ResponseData();
    try {
      for (var i = 0; i < json_list.length; i++) {
        var json_map = json_list[i];
        // 2、从body中获取字段并校验
        // 2.1、前置字段的获取及校验
        var sync_identifier = json_map.get("sync_identifier");  //同步标识
        var bill_type = json_map.get("bill_type");	//发货单类型
        var warehouse_s = json_map.get("warehouse");	//发货仓库
        // var warehouse_type = json_map.get("warehouse_type");	//仓库类型-字段暂无

        sync_identifier = _isNullOrEmpty(sync_identifier) ? sync_identifier : sync_identifier.toString().replaceAll("\"", "");
        bill_type = _isNullOrEmpty(bill_type) ? bill_type : bill_type.toString().replaceAll("\"", "");
        warehouse_s = _isNullOrEmpty(warehouse_s) ? warehouse_s : warehouse_s.toString().replaceAll("\"", "");
        // warehouse_type = _isNullOrEmpty(warehouse_type) ? warehouse_type : warehouse_type.toString().replaceAll("\"", "");

        var lotno = json_map.get("lotno");	//柜号
        var podno = json_map.get("podno");	//货单编号
        lotno = _isNullOrEmpty(lotno) ? lotno : lotno.toString().replaceAll("\"", "");
        podno = _isNullOrEmpty(podno) ? podno : podno.toString().replaceAll("\"", "");
        var lotNo_num = $.queryService.select("shipment_loadbox").eq("lotno", lotno).eq("podno", podno).findAll();

        if (bill_type == 'OTM') {
          // 2.2、TMS业务信息
          if (sync_identifier == 'I') {
            // 2.2.1、新增
            if (lotNo_num.size() > 0) {
              throw '货单编号和柜号关系已存在'
            }else {

            }
          }else if (sync_identifier == 'U') {
            // 2.2.2、修改
            if (lotNo_num.size() <= 0) {
              throw '货单编号和柜号关系不存在'
            }
          }else if (sync_identifier == 'D') {
            // 2.2.3、删除

          }else {
            throw '同步标识错误'
          }

        }else if (bill_type == '自提') {
          // 2.3、自提业务信息
        }else {
          throw '发货单类型错误，应为OTM或自提'
        }
      }

        var shipment_xid = json_map.get("shipment_xid");	//运单号
        var license = json_map.get("license");	//车牌号
        var driver = json_map.get("driver");	//司机
        var driver_tel = json_map.get("driver_tel");//司机号码
        var bl_no = json_map.get("bl_no");	//提单号
        var jzx_no = json_map.get("jzx_no");	//集装箱号
        var qf_no = json_map.get("qf_no");	//铅封号
        var clear_company_fullname = json_map.get("clear_company_fullname");	//结算公司全称
        var clear_company_name = json_map.get("clear_company_name");	//结算公司简称
        var clear_company_erpid = json_map.get("clear_company_erpid");	//结算公司ERPID
        var create_team = json_map.get("create_team");	//创团
        var bill_no = json_map.get("bill_no");	//货单编号
        var contract_No = json_map.get("contract_No");	//合同号
        var so = json_map.get("so");	//so
        var so_line = json_map.get("so_line");	//so行号
        var cabinet_No = json_map.get("cabinet_No");	//柜号
        var sales_item = json_map.get("sales_item");	//销售料号
        var production_item_no = json_map.get("production_item_no");	//生产料号
        var component_power = json_map.get("component_power");	//组件功率
        var type = json_map.get("type");	//type
        var wattage = json_map.get("wattage");	//瓦数
        var number = json_map.get("number");	//数量
        var tuoshu = json_map.get("tuoshu");	//托数
        var maozhong = json_map.get("maozhong");	//毛重
        var volume = json_map.get("volume");	//体积
        var busbar = json_map.get("busbar");	//Busbar
        var color = json_map.get("color");	//color
        var dest = json_map.get("dest");	//目的地
        var remark = json_map.get("remark");	//备注
        // 3、处理数据
        if("I".equals(sync_identifier)){
            //进行新增
        }else if("U".equals(sync_identifier)){
            //进行更新操作
        }else if("D".equals(sync_identifier)){
            //进行删除操作
        }

        //构造返回数据
        data.put("code","200");
        data.put("msg","success");
        data.put("data","");

        result.put("result",data)
        var response_data = common.toJson(result)
        logmsg("=========json=========" + response_data);
        interface_log_map.put("interface_status","10");	//接口状态-正常
    } catch (e) {
        //构造返回数据
        data.put("code","400");
        data.put("msg","fail");
        data.put("data",e);

        result.put("result", data)
        var response_data = common.toJson(result)
        logmsg("======catch===json=========" + response_data);
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    } finally {
      //插入日志表
      interface_log_map.put("interface_code","warehouseShipmentInfoFeedback");	//接口代码
      interface_log_map.put("interface_name","实际发运物流信息反馈");	//接口描述
      interface_log_map.put("interface_type","HTTP");	//接口类型
      interface_log_map.put("external_system","WMS");	//外部系统
      interface_log_map.put("interface_way","接收");	//接口方式
      interface_log_map.put("request_data",bodyJson);	//请求报文
      interface_log_map.put("response_data",response_data);	//响应报文
      $.queryService.insert("interface_log",interface_log_map); //插入日志表

      httpResponse.addHeader('Content-Type', 'application/json')
      httpResponse.writer.print(response_data)
    }
    logmsg("==========warehouseShipmentInfoFeedback====结束====")
}

//仓库地址信息同步接口
httpHandlers.warehouseAddressSync= function ($, httpRequest, httpResponse) {
    logmsg("==========warehouseAddressSync====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_map = common.fromJson(bodyJson)
    logmsg("=========json_map==========" + json_map)

    var data = common.hashMap();
    var result = common.hashMap()
    var interface_log_map = common.hashMap();
    // var ResponseData = Java.type("logwire.web.service.ResponseData");
    // var responseData = new ResponseData();
    // var item;
    try {
        //2、从body中获取字段
        var sync_identifier = json_map.get("sync_identifier");	//同步标识符
  		var location_xid = json_map.get("location_xid");	//地址标识
  		var location_name = json_map.get("location_name");	//地址名称
  		var is_active = json_map.get("is_active");	//是否启用
  		var type = json_map.get("type");	//类型
  		var country = json_map.get("country");	//国家
  		var province = json_map.get("province");	//省份
        var city = json_map.get("city");	//城市
        var district  = json_map.get("district");	//区县
        var description = json_map.get("Description");	//详细地址
        var putawayzone = json_map.get("PUTAWAYZONE");	//库区编码
        var descr = json_map.get("DESCR");	//库区名称

        sync_identifier = _isNullOrEmpty(sync_identifier) ? sync_identifier : sync_identifier.toString().replaceAll("\"", "");
  		location_xid = _isNullOrEmpty(location_xid) ? location_xid : location_xid.toString().replaceAll("\"", "");
  		location_name =  _isNullOrEmpty(location_name) ? location_name :location_name.toString().replaceAll("\"", "");
  		is_active =  _isNullOrEmpty(is_active) ? is_active :is_active.toString().replaceAll("\"", "");
  		type =  _isNullOrEmpty(type) ? type :type.toString().replaceAll("\"", "");
  		country =  _isNullOrEmpty(country) ? country :country.toString().replaceAll("\"", "");
  		province =  _isNullOrEmpty(province) ? province :province.toString().replaceAll("\"", "");
        city =  _isNullOrEmpty(city) ? city :city.toString().replaceAll("\"", "");
        district =  _isNullOrEmpty(district) ? district :district.toString().replaceAll("\"", "");
        description =  _isNullOrEmpty(description) ? description :description.toString().replaceAll("\"", "");
        putawayzone =  _isNullOrEmpty(putawayzone) ? putawayzone :putawayzone.toString().replaceAll("\"", "");
        descr =  _isNullOrEmpty(descr) ? descr :descr.toString().replaceAll("\"", "");

        // 数据是否必填
        if (isNullOrEmpWmsapi(location_xid)) {
          throw '仓库编码不能为空';
        }else if (isNullOrEmpWmsapi(sync_identifier)) {
          throw '同步标识不能为空';
        }else if (isNullOrEmpWmsapi(location_name)) {
          throw '仓库名称不能为空';
        }else if (isNullOrEmpWmsapi(is_active)) {
          throw '是否启用不能为空';
        }else if (isNullOrEmpWmsapi(putawayzone)) {
          throw '库区编码不能为空';
        }else if (isNullOrEmpWmsapi(descr)) {
          throw '库区名称不能为空';
        }else if (is_active != 'Y' && is_active != 'N') {
          throw '是否启用填写错误';
        }else if (isNullOrEmpWmsapi(type)) {
          throw '类型不能为空';
        }else if (isNullOrEmpWmsapi(country)) {
          throw '国家不能为空';
        }else if (isNullOrEmpWmsapi(province)) {
          throw '省份不能为空';
        }else if (isNullOrEmpWmsapi(description)) {
          throw '详细地址不能为空';
        }

        var wms_data_map = common.hashMap();
        wms_data_map.put("location_xid",location_name); //地址标识
  		wms_data_map.put("location_name",location_name); //地址名称
  		wms_data_map.put("is_active",is_active); //是否启用
  		wms_data_map.put("attribute5","仓库工厂"); //类型
  		wms_data_map.put("attribute10",country); //国家
        wms_data_map.put("province",province); //省份
        wms_data_map.put("city",city);  //城市
        wms_data_map.put("district",district);  //区县
        wms_data_map.put("description",description);  //详细地址
        wms_data_map.put("location_gid","TRINA."+location_name); //地址标识-GID
        wms_data_map.put("province_code",province); //省份code
        wms_data_map.put("attribute8",location_xid); //上级编码现在存仓库编码
        wms_data_map.put("attribute7",location_xid); //国际编码存库区编码
        wms_data_map.put("warehouse_type",type); //仓库类别

        // 3、根据同步标识符执行操作
        var tms_location_data = $.queryService.select("location").eq("location_gid","TRINA."+location_name).findAll();
        if ("I".equals(sync_identifier)){
           // 3.1、执行插入操作
           // 3.1.1、检验是否存在该条数据
           if (tms_location_data.size() > 0) {
             throw '地点已存在：标识['+ location_name +']'
           }else {
             // 3.1.2、存表
             wms_data_map.put("country_code3_gid","CN"); //国家代码
             wms_data_map.put("zone4","GLOBAL"); //固定值
             wms_data_map.put("time_zone_gid","Asia/Shanghai"); //时区
             wms_data_map.put("attribute8",location_xid); //上级编码现在存仓库编码
             wms_data_map.put("attribute7",location_xid); //国际编码存库区编码

             $.queryService.insert("location",wms_data_map);
             var location_role_profile_sql = "INSERT INTO location_role_profile "
                 +"(location_gid,"
                 +" LOCATION_ROLE_GID,"
                 +" DOMAIN_NAME,"
                 +" INSERT_USER,"
                 +" INSERT_DATE)"
                 +" VALUES"
                 +"('"+ "TRINA."+location_name +"',"
                 +" 'SHIPFROM/SHIPTO',"
                 +" 'TRINA',"
                 +" 'TRINA.PC',"
                 +" SYSDATE-1/3)"
             logmsg("location_role_profile_sql==========" + location_role_profile_sql);
             $.queryService.jdbcTemplate.update(location_role_profile_sql);

             //库区信息也要插入location表
             wms_data_map.put("location_xid",descr); //库区编码
             wms_data_map.put("location_gid","TRINA."+descr); //库区编码
             wms_data_map.put("location_name",descr); //库区名称
             wms_data_map.put("attribute7",putawayzone); //国际编码存库区编码

               var location_list=$.queryService.select("location").eq("location_gid","TRINA."+descr).findAll("location_gid")
             if(location_list.length<=0){
                 $.queryService.insert("location",wms_data_map);
                 var location_role_profile_sql = "INSERT INTO location_role_profile "
                     +"(location_gid,"
                     +" LOCATION_ROLE_GID,"
                     +" DOMAIN_NAME,"
                     +" INSERT_USER,"
                     +" INSERT_DATE)"
                     +" VALUES"
                     +"('"+ "TRINA."+descr +"',"
                     +" 'SHIPFROM/SHIPTO',"
                     +" 'TRINA',"
                     +" 'TRINA.PC',"
                     +" SYSDATE-1/3)"
                 logmsg("location_role_profile_sql2==========" + location_role_profile_sql);
                 $.queryService.jdbcTemplate.update(location_role_profile_sql);
             }
           }
        }else if("U".equals(sync_identifier)){
           // 3.2、执行更新操作
           // 3.2.1、校验是否存在该条数据
            wms_data_map.put("country_code3_gid","CN"); //国家代码
            wms_data_map.put("zone4","GLOBAL"); //固定值
            wms_data_map.put("time_zone_gid","Asia/Shanghai"); //时区
            wms_data_map.put("attribute8",location_xid); //上级编码现在存仓库编码
            wms_data_map.put("attribute7",location_xid); //国际编码存库区编码
           if (tms_location_data.size() <= 0) {
               //不存在时执行插入操作,插入仓库
               $.queryService.insert("location",wms_data_map);
               var location_role_profile_sql = "INSERT INTO location_role_profile "
                   +"(location_gid,"
                   +" LOCATION_ROLE_GID,"
                   +" DOMAIN_NAME,"
                   +" INSERT_USER,"
                   +" INSERT_DATE)"
                   +" VALUES"
                   +"('"+ "TRINA."+location_name +"',"
                   +" 'SHIPFROM/SHIPTO',"
                   +" 'TRINA',"
                   +" 'TRINA.PC',"
                   +" SYSDATE-1/3)"
               logmsg("location_role_profile_sql==========" + location_role_profile_sql);
               $.queryService.jdbcTemplate.update(location_role_profile_sql);
           }else {
               // 3.2.2、更新仓库
               $.queryService.update("location",wms_data_map);
           }
            //库区信息也要插入location表
            wms_data_map.put("location_xid",descr); //库区名称做xid
            wms_data_map.put("location_gid","TRINA."+descr); //库区名称做gid
            wms_data_map.put("location_name",descr); //库区名称
            wms_data_map.put("attribute8",location_xid); //上级编码现在存库区编码
            wms_data_map.put("attribute7",putawayzone); //上级编码现在存库区编码
            wms_data_map.put("country_code3_gid","CN"); //国家代码
            wms_data_map.put("attribute5","仓库工厂"); //类型
            wms_data_map.put("zone4","GLOBAL"); //固定值
            wms_data_map.put("time_zone_gid","Asia/Shanghai"); //时区
            var location_list=$.queryService.select("location").eq("location_gid","TRINA."+descr).findAll("location_gid")
            if (location_list.length){
                //throw '仓库'+descr+'已存在,不能重复插入'
                //更新库区信息
                $.queryService.update("location",wms_data_map);
            }else{
                //插入库区信息
                $.queryService.insert("location",wms_data_map);
                var location_role_profile_sql = "INSERT INTO location_role_profile "
                    +"(location_gid,"
                    +" LOCATION_ROLE_GID,"
                    +" DOMAIN_NAME,"
                    +" INSERT_USER,"
                    +" INSERT_DATE)"
                    +" VALUES"
                    +"('"+ "TRINA."+descr +"',"
                    +" 'SHIPFROM/SHIPTO',"
                    +" 'TRINA',"
                    +" 'TRINA.PC',"
                    +" SYSDATE-1/3)"
                logmsg("location_role_profile_sql2==========" + location_role_profile_sql);
                $.queryService.jdbcTemplate.update(location_role_profile_sql);
            }
        }else if("D".equals(sync_identifier)){
           // 3.3、执行删除操作-作废is_active标记为N
           // 3.3.1、校验是否存在该条数据
           if (tms_location_data.size() <= 0) {
             throw '地点不存在：标识['+ location_xid +']'
           }else {
             // 3.3.2、作废处理
             //$.queryService.createUpdate("location").eq("location_xid",location_xid).set("is_active","N").update();
             //库区作废
             var kq_data = $.queryService.select("location").eq("location_xid",putawayzone).findAll();
             if (kq_data.size()>0){
                 $.queryService.createUpdate("location").eq("location_xid",putawayzone).set("is_active","N").update();
             }
           }
        }else {
          throw "同步标识错误"
        }
        /*var update_list=$.queryService.select("basemodel").eq("query_type","wms_tms_warehouse").eq("sou1",putawayzone).findAll();
        if (update_list.length>0){
            var origin_des=update_list[0].des
            if (!origin_des.equals(location_xid)){
                var insert_map=common.hashMap()
                insert_map.put("query_type","wms_tms_warehouse")
                insert_map.put("sou1",update_list[0].sou1)
                insert_map.put("sou2",update_list[0].sou2)
                insert_map.put("sou3",update_list[0].sou3)
                insert_map.put("before_des",origin_des)
                insert_map.put("after_des",location_xid)
                $.queryService.insert("basemodel_change_log",insert_map)
                var update_map=common.hashMap()
                update_map.put("id",update_list[0].id)
                update_map.put("des",location_xid)
                $.queryService.update("basemodel",update_map);
            }
        }else{
            //插入基础数据
            var insert_map=common.hashMap()
            insert_map.put("query_type","wms_tms_warehouse")
            insert_map.put("sou1",putawayzone)
            insert_map.put("sou2",descr)
            insert_map.put("des",location_xid)
            $.queryService.insert("basemodel",insert_map);
        }*/

        //构造返回数据
        data.put("code",'200');
        data.put("msg",'success');
        data.put("data",'');

        result.put("result", data)
        var response_data = common.toJson(result)
        logmsg("=========json=========" + response_data);
        interface_log_map.put("interface_status","10");	//接口状态-正常
    } catch (e) {
        //构造返回数据
        data.put("code","400");
        data.put("msg","fail");
        data.put("data",e);

        result.put("result", data)
        var response_data = common.toJson(result)
        logmsg("======catch===json=========" + response_data);
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    } finally {
      //插入日志表
      interface_log_map.put("interface_code","warehouseAddressSync");	//接口代码
      interface_log_map.put("interface_name","仓库地址信息同步");	//接口描述
      interface_log_map.put("interface_type","HTTP");	//接口类型
      interface_log_map.put("external_system","WMS");	//外部系统
      interface_log_map.put("interface_way","接收");	//接口方式
      interface_log_map.put("request_data",bodyJson);	//请求报文
      interface_log_map.put("response_data",response_data);	//响应报文
      $.queryService.insert("interface_log",interface_log_map); //插入日志表

      httpResponse.addHeader('Content-Type', 'application/json')
      httpResponse.writer.print(response_data)
    }
    logmsg("==========warehouseAddressSync====结束====")
}
httpHandlers.warehouseAddressSync.user = 'TRINA.PC'



function isNullOrEmpWmsapi(data) {
    if (data == null || data == undefined || data == '' || common.isNullOrEmpty(data)) {
        return true;
    } else {
        return false;
    }
}

//装车计划反馈接口方法
common.build_Loading_plan_information = function($,datas){
    logmsg("=======build_Loading_plan_information=======" + datas)
    var json_data = common.arrayList();
    datas.forEach(function(data){
        var lines=$.queryService.select("shipment_lineQuery").eq("shipment_gid",data.shipment_gid).ne("scp_deleted","Y").findAll()
        if (lines.length>0){
            lines=create_shipment_lines($,lines)
        }else{
            var sql = "SELECT REPLACE(PACKAGED_ITEM_gid,'TRINA.','')  PACKAGED_ITEM_xid FROM order_release_line WHERE ORDER_RELEASE_GID in(SELECT ORDER_RELEASE_GID  FROM ORDER_MOVEMENT om WHERE shipment_gid in(SELECT SHIPMENT_GID FROM SHIPMENT WHERE attribute1='"+data.attribute1+"')) AND PACKAGED_ITEM_gid !='DEFAULT'"
            var list = $.getQueryService().getJdbcTemplate().queryForList(sql)
            var type=""
            if (list.length){
                type=list[0].PACKAGED_ITEM_XID
            }
            var id_sql = "SELECT id FROM TRI_SHIPMENT_LINE tsl WHERE PACKAGED_ITEM_GID ='DEFAULT' AND SHIPMENT_GID ='"+data.shipment_gid+"'";
            var id_list = $.getQueryService().getJdbcTemplate().queryForList(id_sql)
            var lineXid=id_list.length>0?id_list[0].id:(data.shipment_xid+"-001")
            var map=common.hashMap(
                "type",type,
                "gpiNo",data.attribute2,
                "lineXid",lineXid,
                "receipt_address",data.dest__location_xid,
                "receiptDetailAddress",data.dest__description,
                "contact",data.dest__attribute2,
                "contactPhone",data.dest__attribute3
            )
            logmsg("====map为"+common.toJson(map))
            var tem_list=common.arrayList();
            tem_list.add(map)
            lines=tem_list
        }
        var c_map = common.hashMap(
            "syncIdentifier",data.push_wms_flag=='1'?"U":(data.push_wms_flag=='2'?'D':'I'),  //同步标识
            "shipmentXid",data.shipment_xid, //运单号
            "truckNo",data.attribute11, //车牌号
            "model",data.first_equipment_group_gid, //车型
            "driver",data.attribute9, //司机
            "tel",data.attribute10, //司机电话
            "blNo",data.attribute1, //提单号
            "orderNo",data.attribute12, //委托单号
            "containerNo",data.attribute13, //集装箱号
            "sealNo",data.attribute16, //铅封号
            "eta",data.attribute_date8==null?null:common.formatDateTime(data.attribute_date8, 'yyyy-MM-dd HH:mm:ss'), //eta
            "etd",data.attribute_date6==null?null:common.formatDateTime(data.attribute_date6, 'yyyy-MM-dd HH:mm:ss'), //ETD
            "isChanged",data.is_changed, //能否能够更改
            "earlyPickupDate",data.attribute_date2==null?null:common.formatDateTime(data.attribute_date2, 'yyyy-MM-dd HH:mm:ss'), //预计装箱时间
            "remark",data.remark, //备注
            "salesArea",data.attribute17, //销售区域
            "lines",lines //明细信息
        )
        json_data.add(c_map)
    })
    logmsg("=====装车计划接口参数为========" + json_data)
    var json = common.toJson(json_data)
    return json
}
//组装运单明细数据
function create_shipment_lines($,lines) {
    var list=common.arrayList()
    lines.forEach(function (line) {
        var map=common.hashMap()
        map.put("lineXid",line.id)
        map.put("so",line.so)
        map.put("soLine",line.so_line_no)
        map.put("customer",line.customer)
        map.put("gpiNo",line.gpi_no)
        map.put("customerPiNumber",line.customer_pi_number)
        map.put("whseid",line.whse_id)
        map.put("putawayzone",line.put_away_zone)
        map.put("warehouse",line.warehouse)
        map.put("shipToDetailedAddress",line.sour__description)
        map.put("planArrivalTime",common.isNullOrEmpty(line.early_pickup_date)?null:common.formatDateTime(line.early_pickup_date, 'yyyy-MM-dd HH:mm:ss'))
        map.put("actualArrivalTime",common.isNullOrEmpty(line.actual_arrival_time)?null:common.formatDateTime(line.actual_arrival_time, 'yyyy-MM-dd HH:mm:ss'))
        map.put("lotNo",line.lot_no)
        map.put("qty",line.qty)
        map.put("pkgs",line.pallets)
        map.put("receiptAddress",line.dest__location_xid)
        map.put("receiptDetailAddress",line.dest__description)
        map.put("remark",line.remark)
        map.put("type",line.packaged_item_xid)
        map.put("power",line.power)
        map.put("contact",line.dest__attribute2)
        map.put("contactPhone",line.dest__attribute3)
        list.add(map)
    })
    return list
}
//根据lot号获取仓库信息接口
common.get_warehouse_info_json = function($,datas){
    return   common.toJson(datas)
}

// 每天定时获取发货日期为第二天的运单的库区
tasks.getWhByLot = function($, taskContext, args) {
  logmsg("============getWhByLot===========")
  // 1、查询所有发货日期为第二天的运单及对应lotNo
  var sql = "SELECT BS.SHIPMENT_GID, BS.ATTRIBUTE_DATE2, BSL.PACKAGED_ITEM_GID, BSL.SOURCE_LOCATION_GID, BSL.DEST_LOCATION_GID, BSL.LOT_NO FROM TRI_SHIPMENT_LINE BSL LEFT JOIN SHIPMENT BS ON BSL.SHIPMENT_GID = BS.SHIPMENT_GID WHERE BSL.scp_deleted!='Y' and TO_DATE(TO_CHAR(BS.ATTRIBUTE_DATE2 + 1 / 3, 'YYYY-MM-dd'), 'YYYY-MM-dd') > (TO_DATE(to_CHAR(sysdate, 'YYYY-MM-dd'), 'YYYY-MM-dd')) AND BS.ATTRIBUTE_DATE2 IS NOT NULL AND BS.ATTRIBUTE_NUMBER4 IN ('1','2') AND BSL.LOT_NO IS NOT NULL AND BSL.LOT_NO <> 'null'";
  logmsg("============更新库区sql===========" + sql);
  var list = $.queryService.jdbcTemplate.queryForList(sql);
  logmsg("============更新库区list===========" + list);
  // 2、给数据按lotNo分组/给lot去重并构造接口数据
  if (list.length > 0) {
    var map_by_lot = common.hashMap();
    var datas = common.arrayList();
    var datas_set = new java.util.HashSet();
    // 2.1、按lot分组
    for (var i = 0; i < list.length; i++) {
      if (!_isNullOrEmpty(list[i].LOT_NO)) {
        datas_set.add(list[i].LOT_NO);
        if (!map_by_lot.get(list[i].LOT_NO)) {
          var list_group = common.arrayList();
          list_group.add(list[i].SHIPMENT_GID);
          map_by_lot.put(list[i].LOT_NO,list_group);
        }else {
          map_by_lot.get(list[i].LOT_NO).add(list[i].SHIPMENT_GID);
        }
      }
    }
    logmsg("============map_by_lot===========" + map_by_lot);
    // 2.2、构造接口请求数据
    datas_set.forEach(function(datas_setr){
      var map = common.hashMap();
      map.put("pBatch",datas_setr);
      map.put("shipment_gid",map_by_lot.get(datas_setr));
      datas.add(map);
    })
    logmsg("============更新库区的datas===========" + datas);
    // 3、调用wms库区接口，获取最新库区，并更新运单明细
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var result=adapterProtocolService.outputs(null,"get_warehouse_info_by_lot", datas);
    //var result=adapterProtocolService.outputs(null,"get_warehouse_info_by_lot_test", datas);
    logmsg("=====更新库区返回结果为"+common.toJson(result))
    var result_datas =JSON.parse(result).data
    var interface_log_map = common.hashMap();
    var error_message = '';
    var success_message = '';
    var check_map = common.hashMap(); //仓库校验map
    var success_list=common.arrayList()
    var shipment_gid_list=common.arrayList()
    result_datas.forEach(function (data) {
        var success_map=common.hashMap()
        try {
        var o_warehouse = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).o_warehouse) ? null : JSON.parse(data.x_return_mesg).o_warehouse
        var o_whseid = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).o_whseid) ? null : JSON.parse(data.x_return_mesg).o_whseid
        var p_batch = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).p_batch) ? null : JSON.parse(data.x_return_mesg).p_batch
        logmsg("==========仓库名称为"+o_warehouse+"===========仓库代码为"+o_whseid+"===========p_batch为"+p_batch)
        if (o_warehouse != null) {
          var o_warehouse_list = o_warehouse.split('-');
          o_warehouse = o_warehouse_list[o_warehouse_list.length-1]
          if (!check_map.get(o_warehouse)) {
            var location_list = $.queryService.select("location").eq("location_xid", o_warehouse).findAll("location_gid")
            if (location_list.length <= 0) {
              // throw '返回的仓库'+ o_warehouse +'不正确'
              check_map.put(o_warehouse,'NONE');
            }else {
              check_map.put(o_warehouse,location_list[0].location_gid);
            }
          }
          var location_gid = check_map.get(o_warehouse)
          var lotNo = p_batch;
          var bs_gid_list = map_by_lot.get(p_batch);
          logmsg("============bs_gid_list===========" + bs_gid_list);
          if (location_gid == 'NONE') {
            throw '运单'+ bs_gid_list +'对应lotNo['+ lotNo +']返回的仓库'+ o_warehouse +'不正确；\n\t'
          }else {
            var old_source_location_gids=$.queryService.select("shipment_line").in("shipment_gid",bs_gid_list).eq("lot_no",lotNo).findAll("source_location_gid")
            var old_res=""
            if (old_source_location_gids.length){
                old_res=old_source_location_gids[0].source_location_gid.replace("TRINA.","")
            }
            var shipl_update = $.queryService.createUpdate("shipment_line").in("shipment_gid",bs_gid_list).eq("lot_no",lotNo).set("source_location_gid",location_gid)
            if (!_isNullOrEmpty(o_whseid)) {
              var o_whseid_list = o_whseid.split('-');
              shipl_update.set("whse_id",o_whseid_list[0]).set("put_away_zone",o_whseid_list[o_whseid_list.length-1]).set("warehouse",o_warehouse_list[0])
            }
            shipl_update.update();
            success_message = success_message + '运单'+ bs_gid_list +'对应lotNo['+ lotNo +']查询到有效仓库['+ o_warehouse +']并更新地点为['+ location_gid +']；\n\t'
            success_map.put("shipment_id",bs_gid_list)
            success_map.put("lotno",lotNo)
            success_map.put("old_res",old_res)
            success_map.put("o_warehouse",o_warehouse)
            if (old_res!=o_warehouse){
                //表示原仓库和现仓库不一致才更新
                success_list.add(success_map)
                shipment_gid_list.addAll(bs_gid_list)
            }

          }
        }else {
          var lotNo = p_batch;
          var bs_gid_list = map_by_lot.get(p_batch);
          throw '运单'+ bs_gid_list +'对应lotNo['+ lotNo +']未查询到有效仓库；\n\t'
        }
      } catch (e) {
        error_message = error_message + e;
      }
    })
    logmsg("======success_list为"+common.toJson(success_list))
    logmsg("======shipment_gid_list为"+common.toJson(shipment_gid_list))
    //发送邮件给物流和承运商
    if (shipment_gid_list.length){
        try {
            common.sendUpdateReseEmail($, success_list, shipment_gid_list)
        } catch (e) {
            logmsg("=========发送邮件报错"+e)
        }
    }
    if (error_message != '') {
      if (JSON.parse(result).bizcode=='10000') {
        // 调用成功，但有处理有异常信息
        interface_log_map.put("error_message",error_message+'\n\t'+success_message);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
      }else {
        //调用失败
        interface_log_map.put("error_message",JSON.parse(result).bizmsg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
      }
    }else {
      if(JSON.parse(result).bizcode=='10000'){
        //调用成功，无异常信息
        interface_log_map.put("interface_status","10");	//接口状态-正常
        interface_log_map.put("error_message",success_message);	//异常信息
      }else{
        //调用失败
        interface_log_map.put("error_message",JSON.parse(result).bizmsg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
      }
    }
    interface_log_map.put("interface_code","get_warehouse_info_by_lot");	//接口代码
    interface_log_map.put("interface_name","根据lot号获取仓库信息接口-更新运单明细");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","WMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",common.toJson(datas));	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
  }else {
    var interface_log_map = common.hashMap();
    interface_log_map.put("interface_status","10");	//接口状态-正常
    interface_log_map.put("error_message","无请求数据");	//异常信息
    interface_log_map.put("interface_code","get_warehouse_info_by_lot");	//接口代码
    interface_log_map.put("interface_name","根据lot号获取仓库信息接口-更新运单明细");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","WMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data","[]");	//请求报文
    interface_log_map.put("response_data","");	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
  }
}

//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
  if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
    return true;
  }else {
    return false;
  }
}
//更新库区功能发送邮件
common.sendUpdateReseEmail = function($,success_list,shipment_gid_list){
    var otmHost = $.preferenceService.getString("OtmHost", null, null);
    logmsg("=======发送库区更新功能列表为"+common.toJson(success_list))
    logmsg("=======发送库区更新运单列表为"+common.toJson(shipment_gid_list))
    success_list.forEach(function (item) {
       var serv_list= $.queryService.select("shipment_query").in("shipment_gid",item.shipment_id).findAll("serv__location_xid","insert_user")
       item.put("serv__location_xid",serv_list[0].serv__location_xid)
       item.put("insert_user",serv_list[0].insert_user)
    })
    logmsg("=========组装之后的列表为"+common.toJson(success_list))
    var serv_map = success_list.stream().collect(Collectors.groupingBy(function (order_release) {
        return (order_release.serv__location_xid==null?"":order_release.serv__location_xid)
    }));
    serv_map.forEach(function (key,list) {
        logmsg("===承运商为"+key)
        // 构造邮件
        // 1、标题
        var title="库区更新邮件";
        if (otmHost.indexOf('otm.trinasolar')<0) {
            title="库区更新邮件(测试)";
        }
        // 2.2、正文
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>库区更新邮件提醒，具体信息如下：</h4>"

        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>运单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>lotNo</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>原仓库</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>新仓库</th></tr>"
        for (var k = 0; k < list.length; k++) {
            list[k].shipment_id = _isNullOrEmpty(list[k].shipment_id) ? '' : list[k].shipment_id;
            list[k].lotno = _isNullOrEmpty(list[k].lotno) ? '' : list[k].lotno;
            list[k].old_res = _isNullOrEmpty(list[k].old_res) ? '' : list[k].old_res;
            list[k].o_warehouse = _isNullOrEmpty(list[k].o_warehouse) ? '' : list[k].o_warehouse;
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].shipment_id +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].lotno +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].old_res +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].o_warehouse +"</td></tr>";
        }
        content = content + "</table>"
        content = content + "<h5>谢谢！</h5></body></html>"
        var emailList = common.arrayList();//接收邮箱列表

        // 2.3、邮箱列表
        //查找所有的承运商
        var aattribute4_list=$.queryService.select("location").eq("location_xid",key).findAll("attribute4","location_xid")
        if (aattribute4_list.length){
            aattribute4_list.forEach(function (item) {
                var servprov_email_list = common.isNullOrEmpty(item)?common.arrayList():item.attribute4.split(',');
                if (servprov_email_list.length){
                    for (var m = 0; m < servprov_email_list.length; m++) {
                        logmsg("servprov_email_list[m]=========="+servprov_email_list[m]);
                        if (common.checkSpecialStr(servprov_email_list[m].toString())) {
                            throw '承运商['+ item.location_xid +']维护的邮箱数据['+item.attribute4+']存在特殊字符，请重新维护'
                        }
                    }
                    emailList.addAll(servprov_email_list);
                }
            })
        }
        logmsg("承运商emailList=========="+emailList);
        //记录邮件发送日志
        var email_log_map=common.hashMap()
        email_log_map.put("email_type","库区更新")
        email_log_map.put("email_from","mail.trinasolar.com")
        email_log_map.put("email_to",emailList)
        email_log_map.put("email_title",title)
        email_log_map.put("email_text",content)
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("email_log",email_log_map);
        common.sendEmailWithOutFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content);
    })
    var insert_user_map = success_list.stream().collect(Collectors.groupingBy(function (order_release) {
        return order_release.insert_user
    }));
    insert_user_map.forEach(function (key,list) {
        logmsg("===运单创建人为"+key)
        // 构造邮件
        // 1、标题
        var title="库区更新邮件";
        if (otmHost.indexOf('otm.trinasolar')<0) {
            title="库区更新邮件(测试)";
        }
        // 2.2、正文
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>库区更新邮件提醒，具体信息如下：</h4>"

        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>运单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>lotNo</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>原仓库</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>新仓库</th></tr>"
        for (var k = 0; k < list.length; k++) {
            list[k].shipment_id = _isNullOrEmpty(list[k].shipment_id) ? '' : list[k].shipment_id;
            list[k].lotno = _isNullOrEmpty(list[k].lotno) ? '' : list[k].lotno;
            list[k].old_res = _isNullOrEmpty(list[k].old_res) ? '' : list[k].old_res;
            list[k].o_warehouse = _isNullOrEmpty(list[k].o_warehouse) ? '' : list[k].o_warehouse;
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].shipment_id +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].lotno +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].old_res +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].o_warehouse +"</td></tr>";
        }
        content = content + "</table>"
        content = content + "<h5>谢谢！</h5></body></html>"
        // 2.3、邮箱列表
        var emailList = common.arrayList();//接收邮箱列表
        //查找插入用户邮箱
        var user_email_list=$.queryService.select("basemodel").eq("sou1",key).findAll("des")
        user_email_list.forEach(function (email) {
            emailList.add(email.des)
        })
        logmsg("运单创建人emailList=========="+emailList);
        //记录邮件发送日志
        var email_log_map=common.hashMap()
        email_log_map.put("email_type","库区更新")
        email_log_map.put("email_from","mail.trinasolar.com")
        email_log_map.put("email_to",emailList)
        email_log_map.put("email_title",title)
        email_log_map.put("email_text",content)
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("email_log",email_log_map);
        common.sendEmailWithOutFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content);
    })
}
