var InetAddress = Java.type("java.net.InetAddress");

function logmsg(msg) {
  common.getLogger("**********cmsapi.js**********").info(msg);
}

/*
**报关信息同步接口相关方法
**2、数据转json方法-common.buildBlInformationSyncJsonObject
**3、返回结果处理方法-common.blInformationSyncResult
*/

//报关信息同步接口data转化jsonObject方法
common.buildBlInformationSyncJsonObject = function($,datas){
  logmsg("=======buildblInformationSyncJsonObject=======" + datas)
  var json_data = common.arrayList();
  datas.forEach(function(data){
    var lines=$.queryService.select("order_base_line_query").eq("order_base_gid",data.order_base_gid).ne("scp_deleted","Y").findAll();
    //计算托盘数
    /*var qty=0
    //var lines=$.queryService.select("order_base_line").eq("order_base_gid",data.order_base_gid).findAll("pallets","ac_set","qty");
    //var lines=$.queryService.select("sku_package_query").eq("order_base_gid",data.order_base_gid).findAll();
    var lines=$.queryService.select("order_base_line").eq("order_base_gid",data.order_base_gid).findAll();
    logmsg("=======lines为"+common.toJson(lines))
    var weight=0
    var volume=0
    lines.forEach(function (line) {
      var list=$.queryService.select("sku_package_query").eq("order_base_line_gid",line.order_base_line_gid).findAll()
      if (list.length){
        var sk__per_weight=0
        var sk__per_width=0
        var sk__per_height=0
        var sk__per_length=0
        for (var i = 0; i < list.length; i++) {
           if (list[i].sk__per_weight>list[0].sk__per_weight){
             sk__per_weight=list[i].sk__per_weight
           }else{
             sk__per_weight=list[0].sk__per_weight
           }
           if (list[i].sk__per_width>list[0].sk__per_width){
             sk__per_width=list[i].sk__per_width
           }else{
             sk__per_width=list[0].sk__per_width
           }
          if (list[i].sk__per_height>list[0].sk__per_height){
            sk__per_height=list[i].sk__per_height
          }else{
            sk__per_height=list[0].sk__per_height
          }
          if (list[i].sk__per_length>list[0].sk__per_length){
            sk__per_length=list[i].sk__per_length
          }else{
            sk__per_length=list[0].sk__per_length
          }
        }
        weight+=sk__per_weight==null?0:parseFloat(sk__per_weight)
        volume+=(sk__per_width==null?0:parseFloat(sk__per_width))*(sk__per_height==null?0:parseFloat(sk__per_height))*(sk__per_length==null?0:parseFloat(sk__per_length))
      }
      qty+=line.qty==null?0:line.qty
      //weight+=line.sk__per_weight==null?0:line.sk__per_weight
      //volume+=(line.sk__per_width==null?0:line.sk__per_width)*(line.sk__per_height==null?0:line.sk__per_height)*(line.sk__per_length==null?0:line.sk__per_length)
    })*/
    //账套使用账套对应的id
    var city_hashset=new java.util.HashSet();
    var ac_set_id=null
    if (lines.length){
      var id_list=$.queryService.select("erp_id").eq("code",lines[0].new_ac_set).findAll("id")
      if (id_list.length){
        ac_set_id=id_list[0].id
      }
      lines.forEach(function (line) {
        if (!common.isNullOrEmpty(line.sour__city)){
          city_hashset.add(line.sour__city)
        }
      })
    }
    var source_location=city_hashset.size()>0?city_hashset.toString().replace("[","").replace("]","").replaceAll(",","/"):null
    //计算加成后费用
    var cost=0
    /*var shipmentlist=$.queryService.select("shipment").eq("order_base_gid",data.order_base_gid).findAll("total_actual_cost","t_actual_cost_currency_gid")
    shipmentlist.forEach(function (shipment) {
      cost+=shipment.total_actual_cost==null?0:shipment.total_actual_cost
    })*/
    //币种（运费）赋值
    var currency_type=""
    //计算加成后费用为该基础订单下海运段运单用提单号查询
    var shipmentlist=$.queryService.select("shipment").eq("order_base_gid",data.order_base_gid).eq("attribute_number4","3").findAll("attribute1","t_actual_cost_currency_gid","shipment_gid","hainan_attribute_number8")
    shipmentlist.forEach(function (shipment) {
      var cost_list=$.queryService.select("shipment_cost").eq("shipment_gid",shipment.shipment_gid).eq("cost_gid","USD").eq("accessorial_code_gid","TRINA.海运费").findAll("cost","cost_gid","accessorial_code_gid")
      if (cost_list.length){
        cost_list.forEach(function (cost_item) {
          cost+=common.isNullOrEmpty(shipment.hainan_attribute_number8)?parseFloat(cost_item.cost):(parseFloat(cost_item.cost)*parseFloat(shipment.hainan_attribute_number8))
          currency_type=cost_item.cost_gid
        })
      }
    })
    var servprov_gid=null
    if(!common.isNullOrEmpty(data.servprov_gid)){
      var names=$.queryService.select("servprovQuery").eq("location_gid",data.servprov_gid).findAll("location_name")
      if (names.length){
        servprov_gid=names[0].location_name
      }
    }
    var source_port=data.portofl__attribute7
    var destination_port=data.portofd__attribute7
    if (data.inco_term_gid=='FOB'){
      //如果该基础订单贸易条款为FOB,那么接口中起运港传目的港的值,目的港传空
      source_port=data.portofd__attribute7
      destination_port=null
    }
    var c_map = common.hashMap(
        "sync_identifier",(data.push_cms=="1" || data.push_cms=="4")?"U":(data.push_cms=="2"?"D":"I"),  //同步标识
        "bl_no",data.booking_no, //传cms以订舱号维度传
        "servprov_gid",servprov_gid, //承运商
        "m_vsl_voy",common.isNullOrEmpty(data.f_vsl_voy)?data.m_vsl_voy:data.f_vsl_voy, //船名船次
        "estimated_pack_time",data.early_pickup_date==null?null:common.formatDateTime(data.early_pickup_date, 'yyyy-MM-dd HH:mm:ss'), //预计提货日期
        //"etd",data.etd==null?null:common.formatDateTime(data.etd, 'yyyy-MM-dd HH:mm:ss'), //预计离港日期
        "etd",common.isNullOrEmpty(data.f_vsl_voy)?(data.etd==null?null:common.formatDateTime(data.etd, 'yyyy-MM-dd HH:mm:ss')):(data.f_etd==null?null:common.formatDateTime(data.f_etd, 'yyyy-MM-dd HH:mm:ss')),
        "estimated_delivery_time",data.eta==null?null:common.formatDateTime(data.eta, 'yyyy-MM-dd HH:mm:ss'), //预计到达日期
        "source_port",source_port, //始发港
        "destination_port",destination_port, //目的港
        "source_location",source_location, //起运地
        "transport_mode",data.transport_mode, //运输模式
        "cost",cost, //加成后费用
        "currency_type",currency_type, //币种(运费）
        "weight",data.total_weight==null?0:data.total_weight, //重量
        "volume",data.total_volume==null?0:data.total_volume, //体积
        "region",data.sales_area, //Region(区域)
        "qty",data.total_count==null?0:data.total_count, //件数
        "ac_set",ac_set_id, //账套
        "order_base_gid",data.order_base_gid, //基础订单号
        //"REF_1",data.actual_sail_time==null?null:common.formatDateTime(data.actual_sail_time, 'yyyy-MM-dd HH:mm:ss') ,//实际开船时间
        "REF_1",common.isNullOrEmpty(data.f_vsl_voy)?(data.actual_sail_time==null?null:common.formatDateTime(data.actual_sail_time, 'yyyy-MM-dd HH:mm:ss')):(data.f_atd==null?null:common.formatDateTime(data.f_atd, 'yyyy-MM-dd HH:mm:ss')),
        "REF_2",data.bl_no,  //新增提单号字段
        "REF_3",data.actual_arrive_port_time==null?null:common.formatDateTime(data.actual_arrive_port_time, 'yyyy-MM-dd HH:mm:ss'),//新增实际到港时间
        "REF_4",data.m_vsl_voy
    )
    json_data.add(c_map)
  })
  var json = common.toJson(json_data)
  return json;
}
//报关信息同步接口返回数据处理方法
common.blInformationSyncResult = function($,resultData,result){
  logmsg("=====报关信息同步接口请求参数==========" + resultData);
  logmsg("=====报关信息同步接口返回数据===============" + result);
  var interface_log_map = common.hashMap();
  var request_list=JSON.parse(resultData)
  var update_list=common.arrayList()
  var success_list=common.arrayList()
  var repush_list=common.arrayList()
  request_list.forEach(function (request) {
    update_list.add(request.order_base_gid)
  })
  logmsg("===请求列表为"+common.toJson(request_list))
  if(JSON.parse(result).Success==true){
    //调用成功
    interface_log_map.put("interface_status","10");	//接口状态-正常
    $.queryService.createUpdate("order_base").in("order_base_gid",update_list).set("push_cms","1").update()
  }else{
    //调用失败
    //先用;  分隔
    var list=JSON.parse(result).ErrorMessage.replaceAll("\\s*","").split(";")
    logmsg("=====报关返回列表为"+common.toJson(list))
    if (list.length){
      list.forEach(function (item) {
        if (item.indexOf(":订舱信息创建成功")>0){
          request_list.forEach(function (request) {
            if (request.bl_no==item.substring(0,item.indexOf(":订舱信息创建成功"))){
              success_list.add(request.order_base_gid)
            }
          })
        }
        if (item.indexOf(":订舱号已存在")>0){
          request_list.forEach(function (request) {
            if (request.bl_no==item.substring(0,item.indexOf(":订舱号已存在"))){
              repush_list.add(request.order_base_gid)
            }
          })
        }
      })
    }
    if (success_list.length){
      $.queryService.createUpdate("order_base").in("order_base_gid",success_list).set("push_cms","1").update()
      update_list.removeAll(success_list)
    }
    var push_cms_3=common.arrayList()
    var push_cms_4=common.arrayList()
    if (update_list.length){
      update_list.forEach(function (up_obg) {
        var cms_list= $.queryService.select("order_base").eq("order_base_gid",up_obg).findAll("push_cms")
        if (cms_list.length&&(cms_list[0].push_cms=='1' || cms_list[0].push_cms=='4')){
          push_cms_4.add(up_obg)
        }else{
          push_cms_3.add(up_obg)
        }
      })
      if (push_cms_3.length){
        logmsg("=====push3"+push_cms_3.length)
        $.queryService.createUpdate("order_base").in("order_base_gid",push_cms_3).set("push_cms","3").update()
      }
      if (push_cms_4.length){
        logmsg("=====push4"+push_cms_4.length)
        $.queryService.createUpdate("order_base").in("order_base_gid",push_cms_4).set("push_cms","4").update()
      }
    }
    logmsg("====repush_list为"+common.toJson(repush_list))
    var send_email_ob_gid_list=common.arrayList()
    if (repush_list.length){
      var repush_rows=$.queryService.select("order_base_query").in("order_base_gid",repush_list).findAll()
      repush_rows.forEach(function (item) {
        item.push_cms='1'
        var list=common.arrayList()
        list.add(item)
        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
        //调用报关信息同步接口
        var result=adapterProtocolService.outputs(null, "blInformationSync", list);
        if(JSON.parse(result).Success==true){
          send_email_ob_gid_list.add(item.order_base_gid)
        }
      })
    }
    logmsg("=====要更新邮件表示的基础订单为"+common.toJson(send_email_ob_gid_list))
    if (send_email_ob_gid_list.length){
      //更新基础订单需要发送邮件标识为1
      $.queryService.createUpdate("order_base").in("order_base_gid",send_email_ob_gid_list).set("send_email","1").update()
    }


    interface_log_map.put("error_message",JSON.parse(result).ErrorMessage);	//异常信息
    interface_log_map.put("interface_status","20");	//接口状态-异常
  }
  //插入接口日志记录
  interface_log_map.put("interface_code","logistics_information_feedback");	//接口代码
  interface_log_map.put("interface_name","报关信息同步接口");	//接口描述
  interface_log_map.put("interface_type","HTTP");	//接口类型
  interface_log_map.put("external_system","CMS");	//外部系统
  interface_log_map.put("interface_way","发起");	//接口方式
  interface_log_map.put("request_data",resultData);	//请求报文
  interface_log_map.put("response_data",result);	//响应报文
  $.queryService.insert("interface_log",interface_log_map);
}

//报关结果反馈接口
httpHandlers.CustomsDeclarationResultFeedback = function ($, httpRequest, httpResponse) {
  logmsg("==========报关结果反馈接口====开始====")

  //1、接收body
  var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
  logmsg("=========bodyJson1==========" + bodyJson)
  bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
  logmsg("=========bodyJson2==========" + bodyJson)
  var json_list = common.fromJson(bodyJson)
  logmsg("=========json_list==========" + json_list)

  //构造返回结果
  var data = common.hashMap();
  var interface_log_map = common.hashMap();
  try {
    var count=0
    //2、从body中获取字段,进行遍历
    var result_json_list=common.arrayList()
    json_list.forEach(function(json_map){
      var message=""
      var result_map=common.hashMap()
      json_map = JSON.parse(json_map)
      if (common.isNullOrEmpty(json_map.BL_NO)) {
        //message+=  '第' + (count + 1) + '条提单号不能为空;'
        message=  '提单号不能为空'
      }
      if (common.isNullOrEmpty(json_map.FEEDBACK_STATUS)) {
        //message+= '第' + (count + 1) + '条状态不能为空;'
        message= '状态不能为空'
      }
      var bl_no = json_map.BL_NO;	//提单号
      var feedback_status = json_map.FEEDBACK_STATUS;	//反馈状态
      var check_address = json_map.CHECK_ADDRESS;	//查验地址
      if (feedback_status=='查验'&& common.isNullOrEmpty(check_address)){
        //message+= '第' + (count + 1) + '条状态为查验时,查验地址不能为空;'
        message= '状态为查验时,查验地址不能为空'
      }else if(!(feedback_status=='放行'||feedback_status=='查验'||feedback_status=='已使用台账' ||feedback_status=='已取消台账' )){
        //message+=  '第' + (count + 1) + '条状态填写错误;'
        message=  '状态填写错误'
      }
      var list=$.queryService.select("order_base").eq("booking_no",bl_no).findAll();
      if (list.length<=0){
        //message+=  '第' + (count + 1) + '条提单号:'+bl_no+'在系统中查不到;'
        message=  '提单号在系统中查不到'
      }else{
        json_map.feedback_time=common.isNullOrEmpty(json_map.FEEDBACK_TIME)?null:common.parseDateTime(json_map.FEEDBACK_TIME, 'yyyy-MM-dd HH:mm:ss')
        json_map.order_base_gid=list[0].order_base_gid
        json_map.feedback_status=feedback_status
        json_map.remark=json_map.REMARK
        json_map.check_address=check_address
        //进行更新操作
        //$.queryService.update("order_base",json_map,"feedback_status","check_address","feedback_time","remark")
        $.queryService.createUpdate("order_base").eq("order_base_gid", list[0].order_base_gid)
            .set("feedback_status", feedback_status)
            .set("check_address", check_address)
            .set("feedback_time", json_map.feedback_time)
            .set("remark", json_map.remark)
            .update()
      }
      if (!common.isNullOrEmpty(message)){
        count++
        result_map.put("messsage",message)
        result_map.put("code",500)
        result_map.put("id",json_map.ID)
        result_map.put("bl_no",json_map.BL_NO)
      }else{
        result_map.put("messsage",null)
        result_map.put("code",200)
        result_map.put("id",json_map.ID)
        result_map.put("bl_no",json_map.BL_NO)
      }
      result_json_list.add(result_map)
    })
    if (count>0){
      throw result_json_list
    }else{
      //构造返回数据
      data.put("messageType",'S');
      data.put("message", 'success');
      data.put("code", 200);
      var response_data = common.toJson(data)
      logmsg("=========json=========" + response_data);
      interface_log_map.put("interface_status","10");	//接口状态-正常
    }
  } catch (e) {
    //构造返回数据
    data.put("messageType","F");
    data.put("message", e);
    data.put("code", 500);
    var response_data = common.toJson(data)
    logmsg("======catch===json=========" + response_data);
    interface_log_map.put("error_message",common.toJson(e));	//异常信息
    interface_log_map.put("interface_status","20");	//接口状态-异常
  }
  //插入日志表
  interface_log_map.put("interface_code","CustomsDeclarationResultFeedback");	//接口代码
  interface_log_map.put("interface_name","报关结果反馈接口");	//接口描述
  interface_log_map.put("interface_type","HTTP");	//接口类型
  interface_log_map.put("external_system","CMS");	//外部系统
  interface_log_map.put("interface_way","接收");	//接口方式
  interface_log_map.put("request_data",bodyJson);	//请求报文
  interface_log_map.put("response_data",response_data);	//响应报文
  try {
    $.queryService.insert("interface_log", interface_log_map);
  } catch (e) {
    logmsg("====存储日志表报错"+e)
  }
  httpResponse.addHeader('Content-Type', 'application/json')
  httpResponse.writer.print(response_data);
  logmsg("==========报关结果反馈接口====结束====")
}
httpHandlers.CustomsDeclarationResultFeedback.user = 'TRINA.PC'


/*
**提单信息回传接口相关方法
**1、数据查询方法-common.blInformationReturnDataSelect
**2、数据转json方法-common.buildblInformationReturnJsonObject
**3、返回结果处理方法-common.blInformationReturnResult
*/
//提单信息回传接口data转化jsonObject方法
common.buildBlInformationReturnJsonObject = function($,datas){
  logmsg("=======buildblInformationReturnJsonObject=======" + datas)
  var json_data = common.arrayList();
  var logwireHost = $.getUserPreferenceService().getString("LogwireHost");
  //var otmHost = $.getUserPreferenceService().getString("OtmHost");
  datas.forEach(function(data){
    var image_group = data.image_group;
    logmsg("=======image_group"+image_group)
    var url = '';
    var filename=''
    if (image_group != null && image_group != '' && image_group != undefined) {
      // var inetAddress = InetAddress.getLocalHost();
      // logmsg("==========inetAddress=========" + inetAddress);
      // var host = 'http://10.40.38.130:8888';
      // if (inetAddress.toString().indexOf('217') >= 0) {
      // 	host = 'http://10.32.140.217:8888'
      // }
      // var host = 'http://10.40.38.130:8888';
      // url = url + host+'/handler/fileDownload?path=' + image_group.replace('|','|'+host+'/handler/fileDownload?path=');
      //url = url + logwireHost+'/handler/fileDownload?path=' + image_group.replace('|','|'+logwireHost+'/handler/fileDownload?path=');
      if (image_group.indexOf("|")>=0){
        var image_groups=image_group.split("|")
        for (var j = 0; j < image_groups.length; j++) {
          var image=image_groups[j]
          if (j!=image_groups.length-1){
            url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)+"|"
            filename+=image.substring(0,image.indexOf("="))+"|"
          }else{
            url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)
            filename+=image.substring(0,image.indexOf("="))
          }
        }
        /*image_groups.forEach(function (image) {
          url = url + logwireHost+'/handler/fileDownload?path=' + image.substring(image.indexOf("=")+1)+"|"
        })*/
      }else{
        url = url + logwireHost+'/handler/fileDownload?path=' + image_group.substring(image_group.indexOf("=")+1)
        filename=image_group.substring(0,image_group.indexOf("="))
      }
    }
    logmsg("==========url路径为"+url)
    var c_map = common.hashMap(
        "sync_identifier","I",  //同步标识
        "bl_no",data.bl_no, //提单号
        "booking_no",data.booking_no, //订舱号
        "url",url, //文件下载地址
        "remark","", //备注
        "file_upload_time",data.file_upload_time==null?null:common.formatDateTime(data.file_upload_time, 'yyyy-MM-dd HH:mm:ss'), //代理反馈时间(文件上传时间)
        "on_board_time",data.on_board_time==null?null:common.formatDateTime(data.on_board_time, 'yyyy-MM-dd HH:mm:ss'),
        "clearing_company",data.clearing_company,
        "filename",filename
    )
    json_data.add(c_map)
  })
  var json = common.toJson(json_data)
  return json;
}
//提单信息回传接口返回数据处理方法
common.blInformationReturnResult = function($,requestData,result){
  logmsg("=====提单信息回传接口请求参数==========" + requestData);
  logmsg("=====提单信息回传接口返回数据===============" + result);
  var interface_log_map = common.hashMap();
  var json_result=JSON.parse(result)
  if(json_result.Success){
    //调用成功
    interface_log_map.put("interface_status","10");	//接口状态-正常
  }else{
    //调用失败
    interface_log_map.put("error_message",json_result.ErrorMessage);	//异常信息
    interface_log_map.put("interface_status","20");	//接口状态-异常
  }
  //插入接口日志记录
  interface_log_map.put("interface_code","blInformationReturn");	//接口代码
  interface_log_map.put("interface_name","提单信息回传接口");	//接口描述
  interface_log_map.put("interface_type","HTTP");	//接口类型
  interface_log_map.put("external_system","CMS");	//外部系统
  interface_log_map.put("interface_way","发起");	//接口方式
  interface_log_map.put("request_data",requestData);	//请求报文
  interface_log_map.put("response_data",result);	//响应报文
  $.queryService.insert("interface_log",interface_log_map);
}

//TMS-CMS-BLfiles-TASK
tasks.getPodFromCmsTask = function($, taskContext, args) {
  var list = common.arrayList();
  var interface_log_map = common.hashMap();
  try {
    var datas = common.selectDataGetPodFromCms($, list);

    if (!_isNullOrEmpty(datas)) {
      var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
      var result_json=adapterProtocolService.outputs(null,"getPodFromCms",datas);
      var json = common.buildJson4GetPodFromCms($,datas)
      logmsg("============result_json===" +result_json);
      logmsg("=============json=======" + json);

      var result = JSON.parse(result_json)
      var success = result.Success;
      var errorMessage = result.ErrorMessage;
      var result_data1 = result.Data1;
      logmsg("============result===" + result);
      logmsg("=============success=======" + success);
      logmsg("============errorMessage===" + errorMessage);
      logmsg("============result_data1===" + result_data1);
      if(success == true || success == 'true'){
        //调用成功--全部成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
      }else{
        //调用失败--部分失败
        interface_log_map.put("error_message",errorMessage);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
      }
      try {
        // 处理成功数据，更新状态
        var result_map = JSON.parse(result_data1)
        result_map.forEach(function (result_data11) {
          logmsg("============result_data11===" +result_data11);
          var code = result_data11.CODE;
          var bl_no = result_data11.BL_NO;
          var on_board_time = result_data11.ON_BOARD_TIME;
          var remake = result_data11.REMAKE;
          var address = result_data11.ADDRESS;
          logmsg("============address===" +address);
          var image_group = '';
          var error_msg = result_data11.ERROR_MSG;
          if (!_isNullOrEmpty(address)) {
            logmsg("============address==222=" + address);
            // var address_date = JSON.parse(address)
            address.forEach(function (image_url){
              //文件处理
              // 1、接收到图片url
              var urlpath = image_url.URL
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
              image_group = (image_group == '') ? filename_code : (image_group + '|' + filename_code)
              logmsg("=========image_group=====22===" + image_group)
            });
          }

          for (var i = 0; i < datas.length; i++) {
            logmsg("=========datas[i].cms_bl_no========" + datas[i].cms_bl_no)
            logmsg("=========bl_no========" + bl_no)
            logmsg("=========datas[i].cms_bl_no == bl_no=======" + (datas[i].cms_bl_no == bl_no))
            logmsg("=========bl_no.toString()=======" + bl_no.toString())

            if (datas[i].cms_bl_no == bl_no) {
              logmsg("=========code=======" + code)
              logmsg("=========code == 200 || code == '200'=======" + (code == 200 || code == '200'))
              logmsg("=========code.toString()=======" + code.toString())

              if (code == 200 || code == '200') {
                // 正常
                var order_base_gid = datas[i].order_base_gid;
                var update_sql = "update tri_order_base set image_group = '"+ image_group +"',on_board_time = to_date('"+ on_board_time +"', 'yyyy-MM-dd HH24:mi:ss'),file_upload_time = sysdate-1/3,loading_upload_status='1' where order_base_gid = '"+ order_base_gid +"'";
                logmsg("=========update_sql========" + update_sql)
                $.queryService.jdbcTemplate.update(update_sql);
              }else {
                // 异常-不处理
              }
              datas.remove(i);
              break;
            }
          }
        })
      } catch (e) {
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
      }
      interface_log_map.put("interface_code","getPodFromCMS");	//接口代码
      interface_log_map.put("interface_name","获取CMS提单数据");	//接口描述
      interface_log_map.put("interface_type","HTTP");	//接口类型
      interface_log_map.put("external_system","CMS");	//外部系统
      interface_log_map.put("interface_way","发起");	//接口方式
      interface_log_map.put("request_data",json);	//请求报文
      interface_log_map.put("response_data",result_json);	//响应报文
      $.queryService.insert("interface_log",interface_log_map);
    }else {
      interface_log_map.put("error_message","无请求数据");	//异常信息
      interface_log_map.put("interface_status","10");	//接口状态-异常
      interface_log_map.put("interface_code","getPodFromCMS");	//接口代码
      interface_log_map.put("interface_name","获取CMS提单数据");	//接口描述
      interface_log_map.put("interface_type","HTTP");	//接口类型
      interface_log_map.put("external_system","CMS");	//外部系统
      interface_log_map.put("interface_way","发起");	//接口方式
      interface_log_map.put("request_data","");	//请求报文
      interface_log_map.put("response_data","");	//响应报文
      $.queryService.insert("interface_log",interface_log_map);
    }
  } catch (e) {
    interface_log_map.put("error_message",e);	//异常信息
    interface_log_map.put("interface_status","20");	//接口状态-异常
    interface_log_map.put("interface_code","getPodFromCMS");	//接口代码
    interface_log_map.put("interface_name","获取CMS提单数据");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","CMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data","调用失败");	//请求报文
    interface_log_map.put("response_data","");	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
  }
}
//TMS-CMS-BLfiles-SELECT
common.selectDataGetPodFromCms = function($, list) {
  logmsg("======selectDataGetPodFromCms====开始==");
  var datas = common.arrayList();

  var order_base_sql = "SELECT order_base_gid, cms_bl_no, bl_no, booking_no"
      +" FROM (select ob.order_base_gid,(case when ob.booking_no is null then ob.bl_no else ob.booking_no end) cms_bl_no,ob.bl_no,ob.booking_no"
      +" from tri_order_base ob"
      +" where ob.loading_upload_status in ('0', '3')" //0-未上传、1-已上传、2-已提交、3-被驳回
      +" and (ob.bl_no is not null or ob.booking_no is not null)"
      +" and ob.inco_term_gid = 'FOB')";
  var order_base = $.queryService.jdbcTemplate.queryForList(order_base_sql);
  logmsg("=============order_base_sql============" + order_base_sql);
  logmsg("=============order_base============" + order_base);
  logmsg("=============order_base.length============" + order_base.length);

  datas.addAll(order_base);
  logmsg("======selectDataGetPodFromCms======" + datas.length);
  if(datas!=null && datas.size()>0){
    return datas
  }else{
    return null
  }
}
//TMS-CMS-BLfiles-BUILD
common.buildJson4GetPodFromCms = function($,datas){
  logmsg("=======buildJson4GetPodFromCms====开始===" + datas)
  logmsg("=======buildJson4GetPodFromCms====datas.length===" + datas.length);
  var json_data = common.arrayList();
  datas.forEach(function (data) {
    var c_map = common.hashMap(
        "bl_no",data.cms_bl_no
    )
    json_data.add(c_map)
  })
  var json = common.toJson(json_data)
  logmsg("====json=======" + json)
  return json;
}
//提单重复的邮件发送问题修复
actions.bg_mcs_click = function($,namespace, request, response) {
  var rows = request.body.selectedRows==null?request.body.aux.rows:request.body.selectedRows;
  logmsg("========测试第二次点击")
  logmsg("====rows"+common.toJson(rows))
  var update_list=common.arrayList()
  rows.forEach(function (row) {
    var item=$.queryService.select("order_base_query").eq("order_base_gid",row.order_base_gid).find()
    row.send_email=item.send_email
    row.jmt_file=item.jmt_file
    if (row.send_email=="1"){
      var list=common.arrayList()
      list.add(row)
      var updateMjtPanel=common.hashMap()
      updateMjtPanel.put("total_count",row.total_count)
      updateMjtPanel.put("total_weight",row.total_weight)
      updateMjtPanel.put("jmt_file",row.jmt_file)
      updateMjtPanel.put("total_volume",row.total_volume)
      var image_code=common.isNullOrEmpty(updateMjtPanel.jmt_file)?null:updateMjtPanel.jmt_file.substring(updateMjtPanel.jmt_file.indexOf("=")+1)
      logmsg("====重新发邮件的image_code"+image_code)
      common.sendEmailToGuAndWorkGroup($,list,updateMjtPanel,image_code,row.push_cms,true)
      row.send_email="0"
      update_list.add(row)
    }
  })
  //发送邮件之后更新发送邮件标识去除
  logmsg("=====要更新的基础订单信息为"+common.toJson(update_list))
  if (update_list.length){
    $.queryService.batchUpdate("order_base",update_list,"send_email");
  }

}
